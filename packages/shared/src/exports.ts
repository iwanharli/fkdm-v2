import { z } from "zod";
import { auditGroups, isoDate, regionCode, reportsListInput } from "./contract.ts";
import { userRoles, userStatuses } from "./enums.ts";

/**
 * Columns of the report spreadsheet export, in sheet order. NIK is never exported (v1 did);
 * the reporter's email and phone are personal data and only included when chosen.
 */
export const exportColumns = [
  { key: "code", label: "Kode", group: "Laporan" },
  { key: "title", label: "Judul", group: "Laporan" },
  { key: "description", label: "Uraian", group: "Laporan" },
  { key: "suggestedAction", label: "Usulan penanganan", group: "Laporan" },
  { key: "stakeholder", label: "Pihak terkait", group: "Laporan" },
  { key: "kind", label: "Jenis", group: "Kategori" },
  { key: "field", label: "Bidang", group: "Kategori" },
  { key: "category", label: "Kategori", group: "Kategori" },
  { key: "urgency", label: "Urgensi", group: "Status" },
  { key: "status", label: "Status", group: "Status" },
  { key: "reviewer", label: "Peninjau", group: "Status" },
  { key: "reviewedAt", label: "Waktu tinjauan", group: "Status" },
  { key: "reviewNote", label: "Catatan tinjauan", group: "Status" },
  { key: "occurredAt", label: "Waktu kejadian", group: "Waktu" },
  { key: "createdAt", label: "Waktu laporan", group: "Waktu" },
  { key: "city", label: "Kota/Kab.", group: "Lokasi" },
  { key: "district", label: "Kecamatan", group: "Lokasi" },
  { key: "village", label: "Kelurahan", group: "Lokasi" },
  { key: "locationText", label: "Lokasi kejadian", group: "Lokasi" },
  { key: "lat", label: "Lintang", group: "Lokasi" },
  { key: "lng", label: "Bujur", group: "Lokasi" },
  { key: "reporter", label: "Pelapor", group: "Pelapor" },
  { key: "reporterCode", label: "ID Anggota", group: "Pelapor" },
  { key: "reporterEmail", label: "Email pelapor", group: "Pelapor", personal: true },
  { key: "reporterPhone", label: "Telepon pelapor", group: "Pelapor", personal: true },
  { key: "assignees", label: "Pelapor ditandai", group: "Pelapor" },
  { key: "attachments", label: "Jumlah lampiran", group: "Lainnya" },
  { key: "link", label: "Tautan laporan", group: "Lainnya" },
] as const satisfies readonly { key: string; label: string; group: string; personal?: boolean }[];

export type ExportColumnKey = (typeof exportColumns)[number]["key"];
export const exportColumnKeys = exportColumns.map((c) => c.key) as [
  ExportColumnKey,
  ...ExportColumnKey[],
];
/** Everything except personal data. */
export const defaultExportColumns = exportColumns
  .filter((c) => !("personal" in c))
  .map((c) => c.key);

/** The PDF documentation export holds at most this many reports (with photos it gets heavy). */
export const PDF_EXPORT_LIMIT = 100;
/** Spreadsheet exports stop here; narrow the filters for more. */
export const SHEET_EXPORT_LIMIT = 20_000;

/** Row orders a report export can use; incidents oldest first is v1's documentation order. */
export const reportExportOrders = {
  occurredAsc: "Waktu kejadian, terlama dulu",
  createdDesc: "Waktu laporan, terbaru dulu",
  createdAsc: "Waktu laporan, terlama dulu",
} as const;

/** A list export: the report list filters (without paging) plus what to put in the file. */
export const reportsExportInput = z.object({
  format: z.enum(["xlsx", "csv", "pdf"]),
  filters: reportsListInput.omit({ page: true, pageSize: true }),
  columns: z.array(z.enum(exportColumnKeys)).min(1).default(defaultExportColumns),
  order: z
    .enum(Object.keys(reportExportOrders) as [keyof typeof reportExportOrders])
    .default("occurredAsc"),
  /** PDF only: include photo thumbnails. */
  photos: z.boolean().default(true),
});
export type ReportsExportInput = z.input<typeof reportsExportInput>;

// ---- Users (superadmin) ----

/** Columns of the user export. Email and phone are personal data, off by default. */
export const userExportColumns = [
  { key: "code", label: "ID Anggota", group: "Akun" },
  { key: "name", label: "Nama", group: "Akun" },
  { key: "role", label: "Peran", group: "Akun" },
  { key: "status", label: "Status akun", group: "Akun" },
  { key: "twoFactor", label: "Verifikasi 2 langkah", group: "Akun" },
  { key: "email", label: "Email", group: "Kontak", personal: true },
  { key: "phone", label: "Telepon", group: "Kontak", personal: true },
  { key: "region", label: "Wilayah", group: "Wilayah" },
  { key: "regionCode", label: "Kode wilayah", group: "Wilayah" },
  { key: "reports", label: "Jumlah laporan", group: "Aktivitas" },
  { key: "lastActiveAt", label: "Terakhir aktif", group: "Aktivitas" },
  { key: "createdAt", label: "Terdaftar", group: "Aktivitas" },
] as const satisfies readonly { key: string; label: string; group: string; personal?: boolean }[];

export type UserExportColumnKey = (typeof userExportColumns)[number]["key"];

export const userExportOrders = {
  name: "Nama, A ke Z",
  code: "ID Anggota",
  newest: "Terdaftar, terbaru dulu",
  reports: "Laporan terbanyak dulu",
  lastActive: "Terakhir aktif, terbaru dulu",
} as const;

export const usersExportInput = z.object({
  format: z.enum(["xlsx", "csv"]),
  filters: z.object({
    q: z.string().trim().max(100).optional(),
    role: z.enum(userRoles).optional(),
    status: z.enum(userStatuses).optional(),
    regionCode: regionCode.optional(),
  }),
  columns: z.array(z.enum(userExportColumns.map((c) => c.key) as [UserExportColumnKey])).min(1),
  order: z.enum(Object.keys(userExportOrders) as [keyof typeof userExportOrders]).default("name"),
});
export type UsersExportInput = z.input<typeof usersExportInput>;

// ---- Audit log (superadmin) ----

/** Columns of the audit log export. The IP address is personal data, off by default. */
export const auditExportColumns = [
  { key: "createdAt", label: "Waktu", group: "Kejadian" },
  { key: "action", label: "Aksi", group: "Kejadian" },
  { key: "actionCode", label: "Kode aksi", group: "Kejadian" },
  { key: "actor", label: "Pelaku", group: "Pelaku" },
  { key: "actorCode", label: "ID Anggota pelaku", group: "Pelaku" },
  { key: "ip", label: "Alamat IP", group: "Pelaku", personal: true },
  { key: "entity", label: "Objek", group: "Objek" },
  { key: "entityId", label: "ID objek", group: "Objek" },
  { key: "details", label: "Rincian", group: "Objek" },
] as const satisfies readonly { key: string; label: string; group: string; personal?: boolean }[];

export type AuditExportColumnKey = (typeof auditExportColumns)[number]["key"];

export const auditExportOrders = { newest: "Terbaru dulu", oldest: "Terlama dulu" } as const;

export const auditExportInput = z.object({
  format: z.enum(["xlsx", "csv"]),
  filters: z.object({
    q: z.string().trim().max(100).optional(),
    group: z.enum(Object.keys(auditGroups) as [keyof typeof auditGroups]).optional(),
    /** WIB dates, inclusive. */
    from: isoDate.optional(),
    to: isoDate.optional(),
  }),
  columns: z.array(z.enum(auditExportColumns.map((c) => c.key) as [AuditExportColumnKey])).min(1),
  order: z
    .enum(Object.keys(auditExportOrders) as [keyof typeof auditExportOrders])
    .default("newest"),
});
export type AuditExportInput = z.input<typeof auditExportInput>;

/** The datasets of the export page. */
export const exportDatasets = ["reports", "users", "audit"] as const;
export type ExportDataset = (typeof exportDatasets)[number];

/** Rows the export preview shows. */
export const EXPORT_PREVIEW_ROWS = 10;
