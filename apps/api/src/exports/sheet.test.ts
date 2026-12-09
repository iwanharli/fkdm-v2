import { describe, expect, it } from "vitest";
import { buildCsv } from "./sheet.ts";

describe("buildCsv", () => {
  it("writes a BOM, the labels and escaped cells in column order", () => {
    const csv = buildCsv(
      [
        { key: "name", label: "Nama" },
        { key: "note", label: "Catatan" },
      ],
      [
        ["Budi", 'kata "aman", lanjut'],
        ["=SUM(A1)", null],
      ],
    );
    expect(csv).toBe('﻿Nama,Catatan\r\nBudi,"kata ""aman"", lanjut"\r\n\'=SUM(A1),\r\n');
  });
});
