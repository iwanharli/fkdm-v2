import ExcelJS from "exceljs";
import { expect, test } from "vitest";
import { buildTemplate, ImportFileError, readUsersFile } from "./user-import-excel";

const regions = [
  { label: "31.74 · Kota Administrasi Jakarta Selatan" },
  { label: "31.74.02.1006 · Pasar Manggis" },
];

async function filled(rows: unknown[][]) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await buildTemplate(regions));
  const sheet = wb.getWorksheet("Pengguna");
  if (!sheet) throw new Error("no sheet");
  for (const [i, r] of rows.entries()) sheet.getRow(i + 2).values = r as ExcelJS.CellValue[];
  return new File([await wb.xlsx.writeBuffer()], "isi.xlsx");
}

test("template has the input sheet, a guide and the region list", async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await buildTemplate(regions));
  expect(wb.worksheets.map((s) => s.name)).toEqual(["Pengguna", "Petunjuk", "Wilayah"]);
  expect(wb.getWorksheet("Wilayah")?.getCell("A3").text).toBe("31.74.02.1006 · Pasar Manggis");
  expect(wb.getWorksheet("Pengguna")?.getCell("D2").dataValidation.formulae).toEqual([
    '"Relawan,Admin,Superadmin,Pemantau"',
  ]);
});

test("reads filled rows with their sheet row numbers and skips blank rows", async () => {
  const file = await filled([
    [
      "Siti",
      { text: "siti@contoh.id", hyperlink: "mailto:siti@contoh.id" },
      "0812",
      "Relawan",
      regions[1]?.label,
      "",
    ],
    [],
    ["Budi", "budi@contoh.id", 81234567890, "Admin", "", "rahasia123"],
  ]);
  expect(await readUsersFile(file)).toEqual([
    {
      row: 2,
      name: "Siti",
      email: "siti@contoh.id",
      phone: "0812",
      role: "Relawan",
      region: regions[1]?.label,
      password: "",
    },
    {
      row: 4,
      name: "Budi",
      email: "budi@contoh.id",
      phone: "81234567890",
      role: "Admin",
      region: "",
      password: "rahasia123",
    },
  ]);
});

test("an empty template is rejected", async () => {
  await expect(readUsersFile(await filled([]))).rejects.toBeInstanceOf(ImportFileError);
});
