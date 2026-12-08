import { expect, test } from "vitest";
import type { ExportRow } from "./data.ts";
import { cellValue, csvCell, csvLine, wibCell, wibText } from "./format.ts";

const row = {
  code: "FK-1",
  status: "rejected",
  urgency: "high",
  occurredAt: new Date("2026-12-07T18:30:00Z"),
  reviewedAt: null,
  title: "Banjir",
  reporterPhone: null,
} as unknown as ExportRow;

test("times are shown in Jakarta time", () => {
  expect(wibText(new Date("2026-12-07T18:30:00Z"))).toBe("2026-12-08 01:30");
  expect(wibCell(new Date("2026-12-07T18:30:00Z"))?.toISOString()).toBe("2026-12-08T01:30:00.000Z");
  expect(wibText(null)).toBe("");
});

test("cells: labels, dates, link, empty values", () => {
  expect(cellValue(row, "status", "https://x", false)).toBe("Ditolak");
  expect(cellValue(row, "urgency", "https://x", false)).toBe("Mendesak");
  expect(cellValue(row, "occurredAt", "https://x", false)).toBe("2026-12-08 01:30");
  expect(cellValue(row, "occurredAt", "https://x", true)).toBeInstanceOf(Date);
  expect(cellValue(row, "reviewedAt", "https://x", false)).toBe("");
  expect(cellValue(row, "link", "https://x", false)).toBe("https://x/admin/reports/FK-1");
  expect(cellValue(row, "reporterPhone", "https://x", false)).toBeNull();
});

test("CSV quoting and formula injection", () => {
  expect(csvCell('Kata "kutip", koma')).toBe('"Kata ""kutip"", koma"');
  expect(csvCell("baris\nbaru")).toBe('"baris\nbaru"');
  expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  expect(csvCell("-6.2")).toBe("'-6.2");
  expect(csvCell(-6.2)).toBe("-6.2");
  expect(csvLine(["a", null, 3])).toBe("a,,3\r\n");
});
