// Cell values for spreadsheet exports, kept pure so they are easy to test.
import type { ExportColumnKey } from "@fkdm/shared";
import type { ExportRow } from "./data.ts";

export const STATUS_TEXT = {
  submitted: "Menunggu",
  accepted: "Diterima",
  rejected: "Ditolak",
} as const;
export const URGENCY_TEXT = { normal: "Biasa", high: "Mendesak" } as const;

const WIB_MS = 7 * 3_600_000;

/** "2026-12-08 14:45" in Jakarta time. */
export function wibText(d: Date | null) {
  if (!d) return "";
  return new Date(d.getTime() + WIB_MS).toISOString().slice(0, 16).replace("T", " ");
}

/**
 * Spreadsheets have no time zones: a date cell shows the clock time it was written with. Shift
 * to Jakarta time so the sheet shows WIB.
 */
export const wibCell = (d: Date | null) => (d ? new Date(d.getTime() + WIB_MS) : null);

export type Cell = string | number | Date | null;

/** One cell; `asDate` keeps dates as dates (Excel) instead of text (CSV). */
export function cellValue(
  row: ExportRow,
  key: ExportColumnKey,
  webUrl: string,
  asDate: boolean,
): Cell {
  const date = (d: Date | null) => (asDate ? wibCell(d) : wibText(d));
  switch (key) {
    case "status":
      return STATUS_TEXT[row.status];
    case "urgency":
      return URGENCY_TEXT[row.urgency];
    case "occurredAt":
    case "createdAt":
    case "reviewedAt":
      return date(row[key]);
    case "link":
      return `${webUrl}/admin/reports/${row.code}`;
    default:
      return row[key] ?? null;
  }
}

/** RFC 4180 CSV; a cell that starts like a formula is prefixed so spreadsheets show it as text. */
export function csvCell(v: Cell) {
  if (v === null) return "";
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v === "string") s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvLine = (cells: Cell[]) => `${cells.map(csvCell).join(",")}\r\n`;
