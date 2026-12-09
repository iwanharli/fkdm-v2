// What the export page offers per dataset: who may use it, formats, columns and row orders.
import {
  auditExportColumns,
  auditExportOrders,
  type ExportDataset,
  exportColumns,
  reportExportOrders,
  userExportColumns,
  userExportOrders,
} from "@fkdm/shared";
import {
  ChartColumn,
  FileSpreadsheet,
  FileText,
  type LucideIcon,
  ScrollText,
  Sheet,
  UserCog,
} from "lucide-react";

export type Format = "xlsx" | "csv" | "pdf";

/** The export page's choices: the API's sheet datasets plus the analysis briefing (PDF only). */
export type Dataset = ExportDataset | "analysis";
export const DATASET_LIST: Dataset[] = ["reports", "analysis", "users", "audit"];

export type Column = { key: string; label: string; group: string; personal?: boolean };

export const FORMATS: Record<Format, { label: string; hint: string; icon: LucideIcon }> = {
  xlsx: {
    label: "Excel",
    hint: "Tabel siap olah, bisa difilter dan diurutkan",
    icon: FileSpreadsheet,
  },
  csv: { label: "CSV", hint: "Teks biasa untuk sistem atau aplikasi lain", icon: Sheet },
  pdf: {
    label: "PDF dokumentasi",
    hint: "Sampul ringkasan, lalu tiap laporan dengan foto",
    icon: FileText,
  },
};

export const DATASETS: Record<
  Dataset,
  {
    title: string;
    noun: string;
    description: string;
    icon: LucideIcon;
    /** Tile colours: day and night accents (literal, like the sidebar groups). */
    tone: string;
    superadminOnly: boolean;
    formats: Format[];
    columns: readonly Column[];
    orders: Record<string, string>;
    /** Where the same filters are used. */
    listPage: { href: string; label: string };
    /** Wording of the PDF format when it differs from the report documentation pack. */
    pdf?: { label: string; hint: string };
  }
> = {
  reports: {
    title: "Laporan",
    noun: "laporan",
    description: "Laporan masyarakat lengkap dengan kategori, status, lokasi, dan pelapor.",
    icon: FileText,
    tone: "bg-[#1f6fd1]/12 text-[#1f6fd1] dark:bg-[#5eb3ff]/15 dark:text-[#5eb3ff]",
    superadminOnly: false,
    formats: ["xlsx", "csv", "pdf"],
    columns: exportColumns,
    orders: reportExportOrders,
    listPage: { href: "/admin/reports", label: "Laporan" },
  },
  analysis: {
    title: "Analisis (PDF)",
    noun: "laporan",
    description:
      "Dokumen analisis siap rapat: sampul, daftar isi, tren, pola waktu, wilayah, bidang, dan komunitas.",
    icon: ChartColumn,
    tone: "bg-[#b87a00]/12 text-[#b87a00] dark:bg-[#f5b82e]/15 dark:text-[#f5b82e]",
    superadminOnly: false,
    formats: ["pdf"],
    columns: [],
    orders: {},
    listPage: { href: "/admin/analysis", label: "Analitik" },
    pdf: { label: "PDF analisis", hint: "Sampul, daftar isi, dan 8 bagian bergrafik" },
  },
  users: {
    title: "Pengguna & Akses",
    noun: "pengguna",
    description: "Akun pelapor dan petugas: peran, status, wilayah, dan aktivitas.",
    icon: UserCog,
    tone: "bg-[#d63a4c]/12 text-[#d63a4c] dark:bg-[#ff8a8a]/15 dark:text-[#ff8a8a]",
    superadminOnly: true,
    formats: ["xlsx", "csv"],
    columns: userExportColumns,
    orders: userExportOrders,
    listPage: { href: "/admin/users", label: "Pengguna & Akses" },
  },
  audit: {
    title: "Log audit",
    noun: "catatan",
    description: "Jejak aktivitas sistem: siapa melakukan apa, terhadap apa, dan kapan.",
    icon: ScrollText,
    tone: "bg-[#7a4fd6]/12 text-[#7a4fd6] dark:bg-[#a78bfa]/15 dark:text-[#a78bfa]",
    superadminOnly: true,
    formats: ["xlsx", "csv"],
    columns: auditExportColumns,
    orders: auditExportOrders,
    listPage: { href: "/admin/audit", label: "Log Audit" },
  },
};

/** Everything except personal data, in sheet order. */
export const defaultColumns = (dataset: Dataset) =>
  DATASETS[dataset].columns.filter((c) => !c.personal).map((c) => c.key);

export const STEPS = [
  { title: "Pilih data", hint: "Data yang akan diekspor" },
  { title: "Atur filter", hint: "Baris yang ikut" },
  { title: "Kolom & format", hint: "Isi dan bentuk berkas" },
  { title: "Pratinjau & unduh", hint: "Periksa lalu unduh" },
] as const;

/** A format's label and hint for a dataset. */
export const formatInfo = (dataset: Dataset, format: Format) => ({
  ...FORMATS[format],
  ...(format === "pdf" ? DATASETS[dataset].pdf : undefined),
});

/** What the analysis PDF holds, in order (as built in apps/api/src/exports/analysis-pdf.ts). */
export const ANALYSIS_SECTIONS = [
  ["Ringkasan eksekutif", "Angka utama, temuan, dan sekilas bidang serta wilayah"],
  ["Tren laporan", "Total dan per bidang per satuan waktu"],
  ["Komposisi laporan", "Status, urgensi, jenis, dan sub-kategori"],
  ["Pola waktu kejadian", "Heatmap hari × jam dan jam paling rawan"],
  ["Sebaran wilayah", "Wilayah satu tingkat di bawah dan matriks isu × wilayah"],
  ["Kualitas & respons per bidang", "Diterima, ditolak, mendesak, median tinjau"],
  ["Komunitas pelapor", "Pelapor aktif dan baru, jenis kelamin, kata kunci"],
  ["Catatan metodologi", "Sumber data dan definisi angka"],
] as const;
