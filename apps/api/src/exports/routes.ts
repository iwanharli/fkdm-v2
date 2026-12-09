// Downloads: GET /exports/reports/:code.pdf (one report, for anyone who may open it) and
// POST /exports/:dataset (reports, users or the audit log as Excel or CSV, reports also as a PDF
// documentation pack) and POST /exports/:dataset/preview (the first rows, for the export page).
import { schema } from "@fkdm/db";
import {
  analysisInput,
  EXPORT_PREVIEW_ROWS,
  type ExportDataset,
  exportDatasets,
  isStaff,
  PDF_EXPORT_LIMIT,
  seesSensitive,
} from "@fkdm/shared";
import { and, eq, inArray, like } from "drizzle-orm";
import { Hono } from "hono";
import sharp from "sharp";
import { getAnalysis } from "../analysis.ts";
import { auth } from "../auth.ts";
import { db } from "../db.ts";
import { displayPhoto } from "../display-photo.ts";
import { audit } from "../management.ts";
import { getReport, staffScope } from "../reports.ts";
import { periodDays } from "../sql.ts";
import { analysisHtml } from "./analysis-pdf.ts";
import { exportRows, exportSummary } from "./data.ts";
import {
  BadRequest,
  describeReportFilters,
  type Exporter,
  Forbidden,
  loaders,
  reportRequest,
} from "./datasets.ts";
import { STATUS_TEXT, wibText } from "./format.ts";
import { documentationHtml, esc, type Photo, reportHtml, shortRegion, wib } from "./html.ts";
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
  // The analysis page as a briefing PDF (cover, contents, sections), within the staff scope.
  .post("/analysis", async (c) => {
    const user = await exporter(c.req.raw.headers);
    if (!user) return c.json({ message: "Unauthorized" }, 401);
    if (!isStaff(user.role)) return c.json({ message: "Forbidden" }, 403);
    const parsed = analysisInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ message: "Permintaan ekspor tidak valid" }, 400);
    const input = parsed.data;
    // Granularity follows the period, as the page does by default.
    const days = periodDays(input);
    const granularity =
      days === null ? "month" : days <= 31 ? "day" : days <= 180 ? "week" : "month";
    const data = await getAnalysis(
      { scopeCode: staffScope(user), seesSensitive: seesSensitive(user) },
      { ...input, granularity },
    );
    const [category] = input.categoryId
      ? await db
          .select({ name: schema.categories.name })
          .from(schema.categories)
          .where(eq(schema.categories.id, input.categoryId))
      : [];
    const period =
      input.from || input.to
        ? `${input.from ?? "awal"} s.d. ${input.to ?? "hari ini"}`
        : input.days
          ? `${input.days} hari terakhir`
          : "Semua waktu";
    const html = analysisHtml({
      data,
      logo: await logoUri(),
      scope: [
        { label: "Wilayah", value: shortRegion(data.scope.name) },
        { label: "Periode", value: period },
        { label: "Isu", value: category?.name ?? "Semua bidang" },
        {
          label: "Status & urgensi",
          value: [
            input.status ? STATUS_TEXT[input.status] : "Semua status",
            input.urgency === "high" ? "hanya mendesak" : "",
          ]
            .filter(Boolean)
            .join(", "),
        },
      ],
      printedBy: user.name,
      printedAt: wib(new Date()),
    });
    return handle(async () => {
      const pdf = await htmlToPdf(
        html,
        `FKDM DKI Jakarta · Analisis Laporan ${esc(shortRegion(data.scope.name))}`,
      );
      await audit({ id: user.id }, "export.analysis_pdf", "report", "analysis", {
        filters: input,
        total: data.total,
      });
      const slug = shortRegion(data.scope.name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      return download(new Uint8Array(pdf), "application/pdf", `analisis-${slug}-${stamp()}.pdf`);
    });
  })
  // First rows of any dataset as text, for the export page's preview.
  .post("/:dataset/preview", async (c) => {
    const user = await exporter(c.req.raw.headers);
    if (!user) return c.json({ message: "Unauthorized" }, 401);
    const load = loaderFor(c.req.param("dataset"));
    if (!load) return c.json({ message: "Not found" }, 404);
    return handle(async () => {
      const data = await load(user, await c.req.json().catch(() => null), EXPORT_PREVIEW_ROWS);
      const rows = data.rows(false);
      return Response.json({
        columns: data.columns.map(({ key, label }) => ({ key, label })),
        rows: rows.map((r) => r.map((v) => (v === null ? "" : String(v)))),
        /** Per row, the keys of cells to highlight (e.g. "Mendesak"). */
        alerts: rows.map((_, i) =>
          data.columns.filter((col) => data.alert?.(i, col.key)).map((col) => col.key),
        ),
        total: data.total,
        limit: data.limit,
      });
    });
  })
  // The whole file: Excel or CSV for every dataset, a PDF documentation pack for reports.
  .post("/:dataset", async (c) => {
    const user = await exporter(c.req.raw.headers);
    if (!user) return c.json({ message: "Unauthorized" }, 401);
    const dataset = c.req.param("dataset");
    const load = loaderFor(dataset);
    if (!load) return c.json({ message: "Not found" }, 404);
    const body = await c.req.json().catch(() => null);
    return handle(async () => {
      const data = await load(user, body);
      await audit(
        { id: user.id },
        data.audit.action,
        data.audit.entityType,
        "list",
        data.audit.meta,
      );
      const name = `${data.name}-${stamp()}`;
      if (data.format === "csv")
        return download(
          buildCsv(data.columns, data.rows(false)),
          "text/csv; charset=utf-8",
          `${name}.csv`,
        );
      if (data.format === "xlsx") {
        const xlsx = await buildXlsx({
          sheet: data.sheet,
          columns: data.columns,
          rows: data.rows(true),
          info: { title: data.title, lines: data.info },
          alert: data.alert,
        });
        return download(
          new Uint8Array(xlsx),
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          `${name}.xlsx`,
        );
      }
      return documentationPdf(user, body, name);
    });
  });

/** The signed-in, active account, or null. */
async function exporter(headers: globalThis.Headers): Promise<Exporter | null> {
  const user = (await auth.api.getSession({ headers }))?.user;
  if (user?.status !== "active") return null;
  return { id: user.id, name: user.name, role: user.role, regionCode: user.regionCode ?? null };
}

const loaderFor = (dataset: string) =>
  (exportDatasets as readonly string[]).includes(dataset)
    ? loaders[dataset as ExportDataset]
    : null;

/** Turns a loader's refusals into HTTP answers. */
async function handle(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof Forbidden) return Response.json({ message: "Forbidden" }, { status: 403 });
    if (error instanceof BadRequest)
      return Response.json({ message: "Permintaan ekspor tidak valid" }, { status: 400 });
    if (error instanceof PdfUnavailable) return pdfUnavailable();
    throw error;
  }
}

/** The report list as a PDF documentation pack: cover with totals, then each report. */
async function documentationPdf(user: Exporter, body: unknown, name: string) {
  const req = reportRequest(user, body);
  const { items } = await exportRows(req.access, req.filters, PDF_EXPORT_LIMIT, req.order);
  const pictures = req.photos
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
    summary: await exportSummary(req.access, req.filters, req.filters.regionCode ?? req.scope),
    filters: await describeReportFilters(req.filters, req.scope),
    printedBy: user.name,
    limit: PDF_EXPORT_LIMIT,
  });
  const pdf = await htmlToPdf(html, "FKDM DKI Jakarta · Dokumentasi Laporan");
  return download(new Uint8Array(pdf), "application/pdf", `dokumentasi-${name}.pdf`);
}
