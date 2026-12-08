import { z } from "zod";
import { reportsListInput } from "./contract.ts";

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

/** A list export: the report list filters (without paging) plus what to put in the file. */
export const reportsExportInput = z.object({
  format: z.enum(["xlsx", "csv", "pdf"]),
  filters: reportsListInput.omit({ page: true, pageSize: true }),
  columns: z.array(z.enum(exportColumnKeys)).min(1).default(defaultExportColumns),
  /** PDF only: include photo thumbnails. */
  photos: z.boolean().default(true),
});
export type ReportsExportInput = z.input<typeof reportsExportInput>;
