// Spreadsheet exports: Excel with a styled, filterable sheet plus an info sheet, or plain CSV.
// Any dataset (reports, users, audit log) comes in as columns and rows of cells.
import ExcelJS from "exceljs";
import { type Cell, csvLine } from "./format.ts";

export type SheetColumn = {
  key: string;
  label: string;
  width?: number;
  /** date: dd/mm/yyyy hh:mm; long: wrapped text; coord: 6 decimals; link: a hyperlink. */
  kind?: "date" | "long" | "coord" | "link";
};

export type SheetInfo = { title: string; lines: [string, string][] };

export async function buildXlsx({
  sheet,
  columns,
  rows,
  info,
  alert,
}: {
  /** Name of the data sheet. */
  sheet: string;
  columns: SheetColumn[];
  rows: Cell[][];
  info: SheetInfo;
  /** Cells to show in bold red (e.g. "Mendesak"). */
  alert?: (row: number, key: string) => boolean;
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "FKDM DKI Jakarta";
  wb.created = new Date();

  const ws = wb.addWorksheet(sheet, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columns.map((c) => ({
    header: c.label,
    key: c.key,
    width: c.width ?? (c.kind === "date" ? 18 : 14),
    style:
      c.kind === "date"
        ? { numFmt: "dd/mm/yyyy hh:mm" }
        : c.kind === "coord"
          ? { numFmt: "0.000000" }
          : c.kind === "long"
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

  rows.forEach((cells, i) => {
    const row = ws.addRow(cells);
    columns.forEach((c, j) => {
      const cell = row.getCell(j + 1);
      if (c.kind === "link" && cell.value) {
        cell.value = { text: String(cell.value), hyperlink: String(cell.value) };
        cell.font = { color: { argb: "FF1D4ED8" }, underline: true };
      }
      if (alert?.(i, c.key)) cell.font = { bold: true, color: { argb: "FFD62839" } };
    });
  });
  if (rows.length)
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };

  const meta = wb.addWorksheet("Info");
  meta.columns = [{ width: 24 }, { width: 70 }];
  meta.addRow([info.title]).font = { bold: true, size: 14 };
  meta.addRow([]);
  for (const [k, v] of info.lines) meta.addRow([k, v]).getCell(1).font = { bold: true };

  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** CSV with a BOM so Excel reads UTF-8 names correctly. */
export function buildCsv(columns: SheetColumn[], rows: Cell[][]) {
  let out = `﻿${csvLine(columns.map((c) => c.label))}`;
  for (const r of rows) out += csvLine(r);
  return out;
}
