// Downloads: GET /exports/reports/:code.pdf (one report, for anyone who may open it) and
// POST /exports/reports (the filtered report list as Excel, CSV or a PDF documentation pack, staff only).
import { schema } from "@fkdm/db";
import {
  type ExportColumnKey,
  isStaff,
  PDF_EXPORT_LIMIT,
  reportsExportInput,
  SHEET_EXPORT_LIMIT,
  seesSensitive,
} from "@fkdm/shared";
import { and, eq, inArray, like } from "drizzle-orm";
import { Hono } from "hono";
import sharp from "sharp";
import { auth } from "../auth.ts";
import { db } from "../db.ts";
import { displayPhoto } from "../display-photo.ts";
import { audit } from "../management.ts";
import { getReport, staffScope } from "../reports.ts";
import { exportRows, exportSummary } from "./data.ts";
import { wibText } from "./format.ts";
import { documentationHtml, esc, type Photo, reportHtml } from "./html.ts";
import { htmlToPdf, PdfUnavailable } from "./pdf.ts";
import { buildCsv, buildXlsx } from "./sheet.ts";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";
const LOGO =
  process.env.PDF_LOGO_PATH ??
  new URL("../../../web/public/logo-fkdm-dki.png", import.meta.url).pathname;

let logo: Promise<string | null> | null = null;
const logoUri = () =>
  (logo ??= sharp(LOGO)
    .resize(96)
    .png()
    .toBuffer()
    .then((b) => `data:image/png;base64,${b.toString("base64")}`)
    .catch(() => null));

/** Photo attachments as small JPEG data URIs, `perReport` at most for each report. */
async function photosOf(reportIds: string[], width: number, perReport: number) {
  const files = reportIds.length
    ? await db
        .select({
          id: schema.reportAttachments.id,
          reportId: schema.reportAttachments.reportId,
          name: schema.reportAttachments.originalName,
        })
        .from(schema.reportAttachments)
        .where(
          and(
            inArray(schema.reportAttachments.reportId, reportIds),
            like(schema.reportAttachments.mimeType, "image/%"),
          ),
        )
        .orderBy(schema.reportAttachments.createdAt)
    : [];
  const taken = new Map<string, number>();
  const picked = files.filter((f) => {
    const n = taken.get(f.reportId) ?? 0;
    taken.set(f.reportId, n + 1);
    return n < perReport;
  });
  const byReport = new Map<string, Photo[]>();
  // A few at a time: hundreds of photos must not exhaust memory.
  for (let i = 0; i < picked.length; i += 4) {
    const batch = picked.slice(i, i + 4);
    const sources = await Promise.all(
      batch.map(
        (f) =>
          // The same watermarked copy as on screen, never the original.
          displayPhoto(f.id)
            .then((b) => {
              if (!b) throw new Error("missing");
              return b;
            })
            .then((b) =>
              sharp(b)
                .rotate()
                .resize({ width, height: width, fit: "inside" })
                .jpeg({ quality: 72 })
                .toBuffer(),
            )
            .then((b) => `data:image/jpeg;base64,${b.toString("base64")}`)
            .catch(() => null), // A missing or broken file leaves the photo out, not the export.
      ),
    );
    batch.forEach((f, j) => {
      const src = sources[j];
      if (!src) return;
      byReport.set(f.reportId, [...(byReport.get(f.reportId) ?? []), { name: f.name, src }]);
    });
  }
  return byReport;
}

const stamp = () =>
  wibText(new Date())
    .replace(/[-: ]/g, "")
    .replace(/^(\d{8})(\d{4})$/, "$1-$2");
const download = (body: Uint8Array | string, type: string, name: string) =>
  new Response(body, {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "no-store",
    },
  });
const pdfUnavailable = () =>
  Response.json(
    { message: "Pembuat PDF belum tersedia di server. Hubungi admin sistem." },
    { status: 503 },
  );

export const exportsRoute = new Hono()
  .get("/reports/:file", async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    const user = session?.user;
    if (user?.status !== "active") return c.json({ message: "Unauthorized" }, 401);
    const code = /^(.+)\.pdf$/.exec(c.req.param("file"))?.[1];
    if (!code) return c.json({ message: "Not found" }, 404);

    // Same rights and masking as the report page the person is looking at.
    const report = await getReport(code, user).catch(() => null);
    if (!report) return c.json({ message: "Laporan tidak ditemukan" }, 404);
    const withPhotos = c.req.query("photos") !== "0";
    const ids = await db
      .select({ id: schema.reports.id })
      .from(schema.reports)
      .where(eq(schema.reports.code, report.code));
    const photos =
      withPhotos && ids[0] ? ((await photosOf([ids[0].id], 1000, 30)).get(ids[0].id) ?? []) : [];
    const documents = report.attachments
      .filter((a) => !a.mimeType.startsWith("image/"))
      .map((a) => a.name);
    const html = reportHtml(report, {
      logo: await logoUri(),
      photos,
      documents,
      printedBy: user.name,
      link: `${WEB_URL}${isStaff(user.role) ? "/admin" : ""}/reports/${report.code}`,
    });
    try {
      const pdf = await htmlToPdf(html, `FKDM DKI Jakarta · Laporan ${esc(report.code)}`);
      await audit({ id: user.id }, "export.report_pdf", "report", report.code, {
        photos: withPhotos,
      });
      return download(new Uint8Array(pdf), "application/pdf", `laporan-${report.code}.pdf`);
    } catch (error) {
      if (error instanceof PdfUnavailable) return pdfUnavailable();
      throw error;
    }
  })
  .post("/reports", async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    const user = session?.user;
    if (user?.status !== "active") return c.json({ message: "Unauthorized" }, 401);
    if (!isStaff(user.role)) return c.json({ message: "Forbidden" }, 403);
    const parsed = reportsExportInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ message: "Permintaan ekspor tidak valid" }, 400);
    const { format, columns, photos } = parsed.data;
    const filters = {
      ...parsed.data.filters,
      reviewer: parsed.data.filters.reviewer === "me" ? user.id : parsed.data.filters.reviewer,
    };
    const scope = staffScope(user);
    const access = { scopeCode: scope, seesSensitive: seesSensitive(user) };
    const limit = format === "pdf" ? PDF_EXPORT_LIMIT : SHEET_EXPORT_LIMIT;
    const { items, total } = await exportRows(access, filters, limit);
    const info = await describeFilters(filters, scope, user.name, total, items.length);
    const name = `laporan-fkdm-${stamp()}`;
    await audit({ id: user.id }, "export.reports", "report", "list", {
      format,
      filters,
      columns: format === "pdf" ? undefined : columns,
      rows: items.length,
      total,
    });

    if (format === "csv")
      return download(
        buildCsv(items, columns as ExportColumnKey[], WEB_URL),
        "text/csv; charset=utf-8",
        `${name}.csv`,
      );
    if (format === "xlsx") {
      const xlsx = await buildXlsx(items, columns as ExportColumnKey[], WEB_URL, {
        title: "Ekspor Laporan FKDM DKI Jakarta",
        lines: info,
      });
      return download(
        new Uint8Array(xlsx),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        `${name}.xlsx`,
      );
    }

    const pictures = photos
      ? await photosOf(
          // Photos of sensitive reports stay out of documents meant to be passed around.
          items.filter((r) => !r.sensitive).map((r) => r.id),
          520,
          6,
        )
      : new Map<string, Photo[]>();
    const html = documentationHtml({
      logo: await logoUri(),
      rows: items.map((r) => {
        const list = pictures.get(r.id) ?? [];
        return { ...r, photos: list, documents: r.attachments - list.length };
      }),
      summary: await exportSummary(access, filters, filters.regionCode ?? scope),
      filters: info.filter(([k]) => !["Diekspor oleh", "Waktu ekspor", "Jumlah baris"].includes(k)),
      printedBy: user.name,
      limit: PDF_EXPORT_LIMIT,
    });
    try {
      const pdf = await htmlToPdf(html, "FKDM DKI Jakarta · Dokumentasi Laporan");
      return download(new Uint8Array(pdf), "application/pdf", `dokumentasi-${name}.pdf`);
    } catch (error) {
      if (error instanceof PdfUnavailable) return pdfUnavailable();
      throw error;
    }
  });

const STATUS = { submitted: "Menunggu", accepted: "Diterima", rejected: "Ditolak" } as const;

/** The filters in words, for the export's info sheet and the PDF cover. */
async function describeFilters(
  f: {
    regionCode?: string;
    categoryId?: string;
    status?: keyof typeof STATUS;
    urgency?: string;
    q?: string;
    days: number | null;
    from?: string;
    to?: string;
    dateField: string;
    waitingDays?: number;
    attachments?: string;
    reporterId?: string;
    reviewer?: string;
  },
  scope: string | null,
  by: string,
  total: number,
  shown: number,
): Promise<[string, string][]> {
  const code = f.regionCode ?? scope;
  const [region] = code
    ? await db
        .select({ name: schema.regions.name })
        .from(schema.regions)
        .where(eq(schema.regions.code, code))
    : [];
  const [category] = f.categoryId
    ? await db
        .select({ name: schema.categories.name })
        .from(schema.categories)
        .where(eq(schema.categories.id, f.categoryId))
    : [];
  const [reporter] = f.reporterId
    ? await db
        .select({ name: schema.users.name })
        .from(schema.users)
        .where(eq(schema.users.id, f.reporterId))
    : [];
  const [reviewer] = f.reviewer
    ? await db
        .select({ name: schema.users.name })
        .from(schema.users)
        .where(eq(schema.users.id, f.reviewer))
    : [];
  const dateOf = f.dateField === "occurred" ? "kejadian" : "laporan";
  const period =
    f.from || f.to
      ? `${f.from ?? "awal"} s.d. ${f.to ?? "hari ini"} (tanggal ${dateOf})`
      : f.days
        ? `${f.days} hari terakhir (tanggal ${dateOf})`
        : "Semua waktu";
  const lines: [string, string][] = [
    ["Wilayah", region?.name ?? "Seluruh DKI Jakarta"],
    ["Periode", period],
    ["Status", f.status ? STATUS[f.status] : "Semua status"],
  ];
  if (f.urgency === "high") lines.push(["Urgensi", "Hanya mendesak"]);
  if (category) lines.push(["Kategori", category.name]);
  if (f.q) lines.push(["Pencarian", f.q]);
  if (reporter) lines.push(["Pelapor", reporter.name]);
  if (reviewer) lines.push(["Peninjau", reviewer.name]);
  if (f.waitingDays) lines.push(["Menunggu lebih dari", `${f.waitingDays} hari`]);
  if (f.attachments)
    lines.push(["Lampiran", f.attachments === "with" ? "Ada lampiran" : "Tanpa lampiran"]);
  lines.push(
    ["Jumlah baris", shown < total ? `${shown} dari ${total} (dibatasi)` : String(total)],
    ["Diekspor oleh", by],
    ["Waktu ekspor", `${wibText(new Date())} WIB`],
  );
  return lines;
}
