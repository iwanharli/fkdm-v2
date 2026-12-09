// The export page's datasets (reports, users, audit log): who may export them, their rows as
// sheet cells, and the filters in words. Routes turn these into a preview, Excel or CSV.
import { schema } from "@fkdm/db";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ENTITY_LABEL,
  AUDIT_GROUP_LABEL,
  auditDetails,
  auditExportColumns,
  auditExportInput,
  type ExportColumnKey,
  type ExportDataset,
  exportColumns,
  isStaff,
  PDF_EXPORT_LIMIT,
  ROLE_LABEL,
  reportExportOrders,
  reportsExportInput,
  SHEET_EXPORT_LIMIT,
  seesSensitive,
  userExportColumns,
  userExportOrders,
  usersExportInput,
  type z,
} from "@fkdm/shared";
import { eq } from "drizzle-orm";
import { listAudit } from "../audit-log.ts";
import { db } from "../db.ts";
import { listUsers } from "../management.ts";
import { staffScope } from "../reports.ts";
import { exportRows } from "./data.ts";
import { type Cell, cellValue, STATUS_TEXT, wibCell, wibText } from "./format.ts";
import type { SheetColumn } from "./sheet.ts";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";

export type Exporter = { id: string; name: string; role: string; regionCode: string | null };

/** A loaded export: columns, a row builder (dates as dates for Excel, as text otherwise). */
export type Loaded = {
  format: "xlsx" | "csv" | "pdf";
  /** File name without extension. */
  name: string;
  sheet: string;
  title: string;
  columns: SheetColumn[];
  rows: (asDate: boolean) => Cell[][];
  total: number;
  limit: number;
  /** The filters in words, for the info sheet. */
  info: [string, string][];
  /** What the audit log records about this export. */
  audit: { action: string; entityType: string; meta: Record<string, unknown> };
  alert?: (row: number, key: string) => boolean;
};

export class BadRequest extends Error {}
export class Forbidden extends Error {}

const date = (d: Date | null, asDate: boolean) => (asDate ? wibCell(d) : wibText(d));
const wibNow = () => `${wibText(new Date())} WIB`;
const shown = (n: number, total: number) =>
  n < total ? `${n} dari ${total} (dibatasi)` : String(total);

async function regionName(code: string | null | undefined) {
  if (!code) return null;
  const [r] = await db
    .select({ name: schema.regions.name })
    .from(schema.regions)
    .where(eq(schema.regions.code, code));
  return r?.name ?? code;
}

// ---- Reports ----

const REPORT_WIDTH: Partial<Record<ExportColumnKey, number>> = {
  code: 16,
  title: 40,
  description: 70,
  suggestedAction: 40,
  stakeholder: 30,
  kind: 20,
  field: 22,
  category: 30,
  urgency: 11,
  status: 11,
  reviewer: 22,
  reviewNote: 40,
  city: 22,
  district: 20,
  village: 22,
  locationText: 40,
  reporter: 24,
  reporterCode: 18,
  reporterEmail: 28,
  assignees: 34,
  link: 44,
};
const REPORT_KIND: Partial<Record<ExportColumnKey, SheetColumn["kind"]>> = {
  description: "long",
  suggestedAction: "long",
  stakeholder: "long",
  reviewNote: "long",
  locationText: "long",
  occurredAt: "date",
  createdAt: "date",
  reviewedAt: "date",
  lat: "coord",
  lng: "coord",
  link: "link",
};

/** Parsed report export request, with "me" resolved; also used by the PDF route. */
export function reportRequest(user: Exporter, body: unknown) {
  if (!isStaff(user.role)) throw new Forbidden();
  const parsed = reportsExportInput.safeParse(body);
  if (!parsed.success) throw new BadRequest();
  const filters = {
    ...parsed.data.filters,
    reviewer: parsed.data.filters.reviewer === "me" ? user.id : parsed.data.filters.reviewer,
  };
  const scope = staffScope(user);
  return {
    ...parsed.data,
    filters,
    scope,
    access: { scopeCode: scope, seesSensitive: seesSensitive(user) },
  };
}

async function loadReports(user: Exporter, body: unknown, limitTo?: number): Promise<Loaded> {
  const req = reportRequest(user, body);
  const limit = req.format === "pdf" ? PDF_EXPORT_LIMIT : SHEET_EXPORT_LIMIT;
  const { items, total } = await exportRows(
    req.access,
    req.filters,
    Math.min(limit, limitTo ?? limit),
    req.order,
  );
  const keys = req.columns as ExportColumnKey[];
  return {
    format: req.format,
    name: "laporan-fkdm",
    sheet: "Laporan",
    title: "Ekspor Laporan FKDM DKI Jakarta",
    columns: keys.map((key) => ({
      key,
      label: exportColumns.find((c) => c.key === key)?.label ?? key,
      width: REPORT_WIDTH[key],
      kind: REPORT_KIND[key],
    })),
    rows: (asDate) => items.map((r) => keys.map((k) => cellValue(r, k, WEB_URL, asDate))),
    total,
    limit,
    info: [
      ...(await describeReportFilters(req.filters, req.scope)),
      ["Urutan", reportExportOrders[req.order]],
      ["Jumlah baris", shown(Math.min(total, limit), total)],
      ["Diekspor oleh", user.name],
      ["Waktu ekspor", wibNow()],
    ],
    audit: {
      action: "export.reports",
      entityType: "report",
      meta: {
        format: req.format,
        filters: req.filters,
        columns: req.format === "pdf" ? undefined : keys,
        rows: Math.min(total, limit),
        total,
      },
    },
    alert: (i, key) => key === "urgency" && items[i]?.urgency === "high",
  };
}

/** The report filters in words, for the info sheet and the PDF cover. */
export async function describeReportFilters(
  f: z.output<typeof reportsExportInput>["filters"],
  scope: string | null,
): Promise<[string, string][]> {
  const [category] = f.categoryId
    ? await db
        .select({ name: schema.categories.name })
        .from(schema.categories)
        .where(eq(schema.categories.id, f.categoryId))
    : [];
  const person = async (id?: string) =>
    id
      ? (
          await db
            .select({ name: schema.users.name })
            .from(schema.users)
            .where(eq(schema.users.id, id))
        )[0]?.name
      : undefined;
  const [reporter, reviewer] = await Promise.all([person(f.reporterId), person(f.reviewer)]);
  const dateOf = f.dateField === "occurred" ? "kejadian" : "laporan";
  const period =
    f.from || f.to
      ? `${f.from ?? "awal"} s.d. ${f.to ?? "hari ini"} (tanggal ${dateOf})`
      : f.days
        ? `${f.days} hari terakhir (tanggal ${dateOf})`
        : "Semua waktu";
  const lines: [string, string][] = [
    ["Wilayah", (await regionName(f.regionCode ?? scope)) ?? "Seluruh DKI Jakarta"],
    ["Periode", period],
    ["Status", f.status ? STATUS_TEXT[f.status] : "Semua status"],
  ];
  if (f.urgency === "high") lines.push(["Urgensi", "Hanya mendesak"]);
  if (category) lines.push(["Kategori", category.name]);
  if (f.q) lines.push(["Pencarian", f.q]);
  if (reporter) lines.push(["Pelapor", reporter]);
  if (reviewer) lines.push(["Peninjau", reviewer]);
  if (f.waitingDays) lines.push(["Menunggu lebih dari", `${f.waitingDays} hari`]);
  if (f.attachments)
    lines.push(["Lampiran", f.attachments === "with" ? "Ada lampiran" : "Tanpa lampiran"]);
  return lines;
}

// ---- Users ----

const USER_ORDER = {
  name: { sort: "name", desc: false },
  code: { sort: "code", desc: false },
  newest: { sort: "createdAt", desc: true },
  reports: { sort: "reports", desc: true },
  lastActive: { sort: "lastActiveAt", desc: true },
} as const satisfies Record<keyof typeof userExportOrders, unknown>;

const USER_WIDTH: Record<string, number> = {
  code: 18,
  name: 28,
  role: 13,
  status: 12,
  twoFactor: 12,
  email: 30,
  phone: 16,
  region: 30,
  regionCode: 16,
  reports: 10,
};

async function loadUsers(user: Exporter, body: unknown, limitTo?: number): Promise<Loaded> {
  if (user.role !== "superadmin") throw new Forbidden();
  const parsed = usersExportInput.safeParse(body);
  if (!parsed.success) throw new BadRequest();
  const { format, filters, columns, order } = parsed.data;
  const limit = SHEET_EXPORT_LIMIT;
  const { items, total } = await listUsers({
    ...filters,
    ...USER_ORDER[order],
    page: 1,
    pageSize: Math.min(limit, limitTo ?? limit),
  });
  const cell = (u: (typeof items)[number], key: (typeof columns)[number], asDate: boolean) => {
    switch (key) {
      case "role":
        return ROLE_LABEL[u.role] ?? u.role;
      case "status":
        return u.status === "active" ? "Aktif" : "Nonaktif";
      case "twoFactor":
        return u.twoFactorEnabled ? "Aktif" : "Tidak";
      case "region":
        return u.regionName;
      case "lastActiveAt":
      case "createdAt":
        return date(u[key], asDate);
      default:
        return u[key] ?? null;
    }
  };
  const info: [string, string][] = [
    ["Wilayah", (await regionName(filters.regionCode)) ?? "Semua wilayah"],
    ["Peran", filters.role ? (ROLE_LABEL[filters.role] ?? filters.role) : "Semua peran"],
    [
      "Status akun",
      filters.status ? (filters.status === "active" ? "Aktif" : "Nonaktif") : "Semua",
    ],
  ];
  if (filters.q) info.push(["Pencarian", filters.q]);
  return {
    format,
    name: "pengguna-fkdm",
    sheet: "Pengguna",
    title: "Ekspor Pengguna FKDM DKI Jakarta",
    columns: columns.map((key) => ({
      key,
      label: userExportColumns.find((c) => c.key === key)?.label ?? key,
      width: USER_WIDTH[key],
      kind: key === "lastActiveAt" || key === "createdAt" ? "date" : undefined,
    })),
    rows: (asDate) => items.map((u) => columns.map((k) => cell(u, k, asDate))),
    total,
    limit,
    info: [
      ...info,
      ["Urutan", userExportOrders[order]],
      ["Jumlah baris", shown(Math.min(total, limit), total)],
      ["Diekspor oleh", user.name],
      ["Waktu ekspor", wibNow()],
    ],
    audit: {
      action: "export.users",
      entityType: "user",
      meta: { format, filters, columns, rows: Math.min(total, limit), total },
    },
  };
}

// ---- Audit log ----

const AUDIT_WIDTH: Record<string, number> = {
  action: 36,
  actionCode: 24,
  actor: 26,
  actorCode: 18,
  ip: 16,
  entity: 14,
  entityId: 38,
  details: 60,
};

async function loadAudit(user: Exporter, body: unknown, limitTo?: number): Promise<Loaded> {
  if (user.role !== "superadmin") throw new Forbidden();
  const parsed = auditExportInput.safeParse(body);
  if (!parsed.success) throw new BadRequest();
  const { format, filters, columns, order } = parsed.data;
  const limit = SHEET_EXPORT_LIMIT;
  const { items, total } = await listAudit(
    { q: filters.q, group: filters.group, page: 1, pageSize: Math.min(limit, limitTo ?? limit) },
    { from: filters.from, to: filters.to, oldest: order === "oldest" },
  );
  const cell = (e: (typeof items)[number], key: (typeof columns)[number], asDate: boolean) => {
    switch (key) {
      case "createdAt":
        return date(e.createdAt, asDate);
      case "action":
        return AUDIT_ACTION_LABEL[e.action] ?? e.action;
      case "actionCode":
        return e.action;
      case "actor":
        return e.actorName ?? "Sistem";
      case "entity":
        return e.entityType ? (AUDIT_ENTITY_LABEL[e.entityType] ?? e.entityType) : null;
      case "details":
        return auditDetails(e.meta);
      default:
        return e[key] ?? null;
    }
  };
  const period =
    filters.from || filters.to
      ? `${filters.from ?? "awal"} s.d. ${filters.to ?? "hari ini"}`
      : "Semua waktu";
  const info: [string, string][] = [
    ["Periode", period],
    ["Kelompok", filters.group ? AUDIT_GROUP_LABEL[filters.group] : "Semua aktivitas"],
  ];
  if (filters.q) info.push(["Pencarian", filters.q]);
  return {
    format,
    name: "log-audit-fkdm",
    sheet: "Log audit",
    title: "Ekspor Log Audit FKDM DKI Jakarta",
    columns: columns.map((key) => ({
      key,
      label: auditExportColumns.find((c) => c.key === key)?.label ?? key,
      width: AUDIT_WIDTH[key],
      kind: key === "createdAt" ? "date" : key === "details" ? "long" : undefined,
    })),
    rows: (asDate) => items.map((e) => columns.map((k) => cell(e, k, asDate))),
    total,
    limit,
    info: [
      ...info,
      ["Urutan", order === "oldest" ? "Terlama dulu" : "Terbaru dulu"],
      ["Jumlah baris", shown(Math.min(total, limit), total)],
      ["Diekspor oleh", user.name],
      ["Waktu ekspor", wibNow()],
    ],
    audit: {
      action: "export.audit",
      entityType: "audit_log",
      meta: { format, filters, columns, rows: Math.min(total, limit), total },
    },
  };
}

export const loaders: Record<
  ExportDataset,
  (user: Exporter, body: unknown, limitTo?: number) => Promise<Loaded>
> = { reports: loadReports, users: loadUsers, audit: loadAudit };
