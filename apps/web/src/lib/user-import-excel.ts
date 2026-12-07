// Excel files for bulk user import: the template, reading a filled template, and the result list.
// exceljs is large, so it is loaded only when one of these runs.
import type { ImportUsersInput, ImportUsersResult } from "@fkdm/shared";

type Row = ImportUsersInput["rows"][number];

const SHEET = "Pengguna";
const MAX_ROWS = 500;
const ROLE_OPTIONS = ["Relawan", "Admin", "Superadmin", "Pemantau"];
const NAVY = "FF14213D";

/** Template columns; the header text is also how a filled file is read back. */
const COLUMNS: { key: keyof Omit<Row, "row">; header: string; width: number; match: RegExp }[] = [
  { key: "name", header: "Nama lengkap *", width: 30, match: /nama/i },
  { key: "email", header: "Email *", width: 32, match: /e-?mail/i },
  { key: "phone", header: "Nomor HP", width: 18, match: /hp|telepon|phone/i },
  { key: "role", header: "Peran *", width: 14, match: /peran|role/i },
  { key: "region", header: "Wilayah", width: 58, match: /wilayah|region/i },
  { key: "password", header: "Kata sandi", width: 18, match: /sandi|password/i },
];

async function excel() {
  return (await import("exceljs")).default;
}

export function downloadBlob(data: ArrayBuffer, filename: string) {
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Header row: navy fill, white bold text, frozen. */
function styleHeader(row: import("exceljs").Row) {
  row.height = 22;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.alignment = { vertical: "middle" };
  });
}

export async function buildTemplate(regions: { label: string }[]) {
  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  wb.creator = "FKDM DKI Jakarta";

  const sheet = wb.addWorksheet(SHEET, { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(sheet.getRow(1));
  // Text format keeps the leading 0 of phone numbers.
  sheet.getColumn("phone").numFmt = "@";
  sheet.getColumn("password").numFmt = "@";
  const last = MAX_ROWS + 1;
  for (let r = 2; r <= last; r++) {
    sheet.getCell(`D${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${ROLE_OPTIONS.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Peran tidak dikenal",
      error: `Pilih salah satu: ${ROLE_OPTIONS.join(", ")}`,
    };
    sheet.getCell(`E${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`Wilayah!$A$2:$A$${regions.length + 1}`],
      showErrorMessage: true,
      errorTitle: "Wilayah tidak dikenal",
      error: "Pilih dari daftar di sheet Wilayah.",
    };
  }

  const guide = wb.addWorksheet("Petunjuk");
  guide.getColumn(1).width = 110;
  const lines: [string, boolean?][] = [
    ["Petunjuk impor pengguna FKDM", true],
    [""],
    [
      '1. Isi data di sheet "Pengguna", satu baris untuk satu orang, mulai baris 2. Jangan ubah judul kolom.',
    ],
    [`2. Maksimal ${MAX_ROWS} baris per file.`],
    ["3. Kolom bertanda * wajib diisi."],
    [""],
    ["Kolom", true],
    ["Nama lengkap *  : minimal 2 huruf."],
    ["Email *         : harus unik. Dipakai untuk masuk, selain ID Anggota."],
    ["Nomor HP        : opsional, unik, contoh 081234567890."],
    ["Peran *         : Relawan, Admin, Superadmin, atau Pemantau. Kosong = Relawan."],
    ["                  Admin meninjau laporan di wilayahnya; Pemantau hanya melihat."],
    ['Wilayah         : pilih dari daftar (sheet "Wilayah"). Kosong = seluruh Jakarta.'],
    ["                  Untuk relawan, isi kelurahan tempat ia bertugas."],
    ["Kata sandi      : opsional, minimal 8 karakter. Kosong = dibuatkan sandi acak."],
    [""],
    [
      "Setelah diunggah, sistem memeriksa setiap baris lebih dulu. Baris yang bermasalah ditampilkan beserta alasannya",
    ],
    [
      "dan tidak ikut disimpan. Setelah impor, unduh daftar akun untuk melihat ID Anggota dan sandi acak yang dibuat.",
    ],
    ["Sandi acak hanya ditampilkan sekali; sampaikan langsung ke masing-masing pengguna."],
    [""],
    ["Contoh", true],
  ];
  for (const [text, bold] of lines) {
    const row = guide.addRow([text]);
    if (bold) row.font = { bold: true, size: 12, color: { argb: NAVY } };
  }
  guide.getRow(1).font = { bold: true, size: 16, color: { argb: NAVY } };
  const example = guide.addRow(COLUMNS.map((c) => c.header));
  example.font = { bold: true };
  guide.addRow([
    "Siti Rahmawati",
    "siti@contoh.id",
    "081234567890",
    "Relawan",
    regions.find((r) => r.label.startsWith("31.74.02.1006"))?.label ?? "31.74.02.1006",
    "",
  ]);
  guide.addRow([
    "Budi Santoso",
    "budi@contoh.id",
    "",
    "Admin",
    regions.find((r) => r.label.startsWith("31.74 "))?.label ?? "31.74",
    "",
  ]);
  for (let c = 2; c <= COLUMNS.length; c++) guide.getColumn(c).width = COLUMNS[c - 1]?.width ?? 20;

  const list = wb.addWorksheet("Wilayah", { views: [{ state: "frozen", ySplit: 1 }] });
  list.columns = [{ header: "Kode · Nama wilayah", key: "label", width: 72 }];
  styleHeader(list.getRow(1));
  for (const r of regions) list.addRow([r.label]);

  return wb.xlsx.writeBuffer();
}

export class ImportFileError extends Error {}

/** Reads the "Pengguna" sheet (or the first sheet) of a filled template; blank rows are skipped. */
export async function readUsersFile(file: File): Promise<Row[]> {
  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new ImportFileError("File tidak bisa dibaca. Pastikan formatnya .xlsx (Excel).");
  }
  const sheet = wb.getWorksheet(SHEET) ?? wb.worksheets[0];
  if (!sheet) throw new ImportFileError("File tidak berisi sheet.");

  const header = sheet.getRow(1);
  const index = new Map<keyof Omit<Row, "row">, number>();
  header.eachCell((cell, col) => {
    const column = COLUMNS.find((c) => c.match.test(cell.text) && !index.has(c.key));
    if (column) index.set(column.key, col);
  });
  if (!index.has("name") || !index.has("email")) {
    throw new ImportFileError(
      'Kolom "Nama lengkap" dan "Email" tidak ditemukan. Gunakan template terbaru.',
    );
  }

  const rows: Row[] = [];
  sheet.eachRow((row, number) => {
    if (number === 1) return;
    const text = (key: keyof Omit<Row, "row">) => {
      const col = index.get(key);
      return col ? row.getCell(col).text.trim() : "";
    };
    const values = {
      name: text("name"),
      email: text("email"),
      phone: text("phone"),
      role: text("role"),
      region: text("region"),
      password: text("password"),
    };
    if (Object.values(values).some(Boolean)) rows.push({ row: number, ...values });
  });
  if (!rows.length) throw new ImportFileError("Sheet Pengguna masih kosong.");
  if (rows.length > MAX_ROWS)
    throw new ImportFileError(`File berisi ${rows.length} baris; maksimal ${MAX_ROWS} per impor.`);
  return rows;
}

/** List of created accounts with their member ID and generated password, to hand out. */
export async function buildResultFile(rows: Row[], result: ImportUsersResult) {
  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Akun dibuat", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "Baris", key: "row", width: 8 },
    { header: "ID Anggota", key: "code", width: 14 },
    { header: "Nama", key: "name", width: 30 },
    { header: "Email", key: "email", width: 32 },
    { header: "Peran", key: "role", width: 12 },
    { header: "Kata sandi", key: "password", width: 20 },
  ];
  styleHeader(sheet.getRow(1));
  const byRow = new Map(rows.map((r) => [r.row, r]));
  for (const r of result.rows) {
    if (!r.code) continue;
    const src = byRow.get(r.row);
    sheet.addRow({
      row: r.row,
      code: r.code,
      name: src?.name,
      email: src?.email.toLowerCase(),
      role: src?.role || "Relawan",
      password: r.password ?? "(sesuai file)",
    });
  }
  sheet.getColumn("password").font = { name: "Consolas" };
  return wb.xlsx.writeBuffer();
}
