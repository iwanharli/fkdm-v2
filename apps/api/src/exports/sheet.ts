// Spreadsheet exports: Excel with a styled, filterable sheet plus an info sheet, or plain CSV.
import { type ExportColumnKey, exportColumns } from "@fkdm/shared";
import ExcelJS from "exceljs";
import type { ExportRow } from "./data.ts";
import { cellValue, csvLine } from "./format.ts";

const WIDTH: Partial<Record<ExportColumnKey, number>> = {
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
const LONG = new Set<ExportColumnKey>([
  "description",
  "suggestedAction",
  "stakeholder",
  "reviewNote",
  "locationText",
]);
const DATES = new Set<ExportColumnKey>(["occurredAt", "createdAt", "reviewedAt"]);

const labelOf = (key: ExportColumnKey) => exportColumns.find((c) => c.key === key)?.label ?? key;

export type SheetInfo = { title: string; lines: [string, string][] };

export async function buildXlsx(
  rows: ExportRow[],
  keys: ExportColumnKey[],
  webUrl: string,
  info: SheetInfo,
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "FKDM DKI Jakarta";
  wb.created = new Date();

  const ws = wb.addWorksheet("Laporan", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = keys.map((key) => ({
    header: labelOf(key),
    key,
    width: WIDTH[key] ?? (DATES.has(key) ? 18 : 14),
    style: DATES.has(key)
      ? { numFmt: "dd/mm/yyyy hh:mm" }
      : key === "lat" || key === "lng"
        ? { numFmt: "0.000000" }
        : LONG.has(key)
          ? { alignment: { wrapText: true, vertical: "top" } }
          : { alignment: { vertical: "top" } },
  }));
  const header = ws.getRow(1);
  header.height = 22;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1736" } };
    cell.alignment = { vertical: "middle" };
  });

  for (const r of rows) {
    const row = ws.addRow(Object.fromEntries(keys.map((k) => [k, cellValue(r, k, webUrl, true)])));
    if (keys.includes("link")) {
      const cell = row.getCell("link");
      cell.value = { text: String(cell.value), hyperlink: String(cell.value) };
      cell.font = { color: { argb: "FF1D4ED8" }, underline: true };
    }
    if (keys.includes("urgency") && r.urgency === "high")
      row.getCell("urgency").font = { bold: true, color: { argb: "FFD62839" } };
  }
  if (rows.length)
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: keys.length } };

  const meta = wb.addWorksheet("Info");
  meta.columns = [{ width: 24 }, { width: 70 }];
  meta.addRow([info.title]).font = { bold: true, size: 14 };
  meta.addRow([]);
  for (const [k, v] of info.lines) meta.addRow([k, v]).getCell(1).font = { bold: true };

  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** CSV with a BOM so Excel reads UTF-8 names correctly. */
export function buildCsv(rows: ExportRow[], keys: ExportColumnKey[], webUrl: string) {
  let out = `﻿${csvLine(keys.map(labelOf))}`;
  for (const r of rows) out += csvLine(keys.map((k) => cellValue(r, k, webUrl, false)));
  return out;
}
