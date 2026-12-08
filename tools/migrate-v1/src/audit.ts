// Audit of v1 data before migration: applies the clean-up rules (src/clean.ts) without writing
// anywhere except the report, and lists every automatic correction and every row that needs a
// person to decide. Read-only on v1 (use the fkdm_v1_ro role).
// Usage: node --env-file=../../.env src/audit.ts <out.xlsx>   (needs V1_DATABASE_URL, V1_STORAGE_DIR)
import { stat } from "node:fs/promises";
import { join } from "node:path";
import ExcelJS from "exceljs";
import postgres from "postgres";
import {
  categoryKey,
  cleanLine,
  cleanName,
  cleanText,
  cleanTitle,
  distanceKm,
  fixOccurredAt,
  inJakarta,
  mapCustomCategory,
  normalizeEmail,
  normalizePhone,
  placeholderEmail,
  TEST_CATEGORY,
} from "./clean.ts";
import { mapStatus, parseGps } from "./map.ts";

const out = process.argv[2];
const { V1_DATABASE_URL, V1_STORAGE_DIR } = process.env;
if (!out || !V1_DATABASE_URL || !V1_STORAGE_DIR)
  throw new Error("Usage: audit.ts <out.xlsx> with V1_DATABASE_URL and V1_STORAGE_DIR set");

const v1 = postgres(V1_DATABASE_URL, { max: 1 });

type Fix = {
  entity: string;
  code: string;
  field: string;
  before: string;
  after: string;
  rule: string;
};
type Review = { entity: string; code: string; issue: string; detail: string };
const fixes: Fix[] = [];
const reviews: Review[] = [];
const str = (v: unknown) =>
  v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
function fix(
  entity: string,
  code: string,
  field: string,
  before: unknown,
  after: unknown,
  rule: string,
) {
  if (str(before) !== str(after))
    fixes.push({ entity, code, field, before: str(before), after: str(after), rule });
}
const review = (entity: string, code: string, issue: string, detail = "") =>
  reviews.push({ entity, code, issue, detail });

// ---- Regions (centroids for GPS checks) ----
const regions = new Map(
  (
    await v1<
      { code: string; name: string; lat: number; lng: number }[]
    >`SELECT code, name, lat, lng FROM t_regions`
  ).map((r) => [r.code, r]),
);

// ---- Users ----
const users =
  await v1`SELECT user_code, name, email, phone, role, is_active, region_code FROM users ORDER BY id`;
const phoneOwner = new Map<string, string>();
const emailOwner = new Map<string, string>();
let placeholders = 0;
for (const u of users) {
  const code = u.user_code as string;
  fix("pengguna", code, "nama", u.name, cleanName(u.name), "nama dirapikan");
  if (!cleanName(u.name)) review("pengguna", code, "nama kosong");

  const email = normalizeEmail(u.email);
  if (!email) {
    if (cleanLine(u.email)) review("pengguna", code, "email tidak valid", u.email);
    fix(
      "pengguna",
      code,
      "email",
      u.email,
      placeholderEmail(code),
      "email pengganti (tidak punya email)",
    );
    placeholders++;
  } else {
    fix("pengguna", code, "email", u.email, email, "email huruf kecil");
    const other = emailOwner.get(email);
    if (other) review("pengguna", code, "email sama dengan akun lain", other);
    else emailOwner.set(email, code);
  }

  const phone = normalizePhone(u.phone);
  if (cleanLine(u.phone) && !phone) review("pengguna", code, "nomor HP tidak valid", u.phone);
  fix("pengguna", code, "telepon", u.phone, phone, "format +62");
  if (phone) {
    const other = phoneOwner.get(phone);
    if (other) review("pengguna", code, "nomor HP sama dengan akun lain", other);
    else phoneOwner.set(phone, code);
  }

  if (!cleanLine(u.region_code)) review("pengguna", code, "tanpa wilayah", u.role);
  // Members above kelurahan level are coordinators (city or district) by design; only the
  // province level ("31") is unexpected for a member.
  else if (u.role === "member" && String(u.region_code).length === 2)
    review("pengguna", code, "pelapor berwilayah seluruh Jakarta", `wilayah ${u.region_code}`);
}

// ---- Reports ----
const reports = await v1`
  SELECT issue_code, user_code, main_category_code, selected_category_code, custom_category_name, title,
         description, status, issue_location, issue_solution, issue_stakeholder, region_code, gps_latlon,
         is_active, reviewed_by_user_code, issue_datetime, created_at
  FROM t_issue_recorded ORDER BY id`;
const history = await v1`
  SELECT issue_code, user_code, status FROM t_issue_recorded_history ORDER BY id`;
const reviewerFromHistory = new Map<string, string>();
for (const h of history)
  if (h.status === "diterima" || h.status === "ditolak")
    reviewerFromHistory.set(h.issue_code, h.user_code);
const userRegion = new Map(
  users.map((u) => [u.user_code as string, (u.region_code as string) ?? ""]),
);

type CustomGroup = { root: string; key: string; variants: Map<string, number>; count: number };
const custom = new Map<string, CustomGroup>();
const seenTitle = new Map<string, { code: string; at: number }>();

for (const r of reports) {
  const code = r.issue_code as string;
  fix("laporan", code, "judul", r.title, cleanTitle(r.title), "judul dirapikan");
  fix("laporan", code, "uraian", r.description, cleanText(r.description), "spasi dan baris kosong");
  fix(
    "laporan",
    code,
    "lokasi (teks)",
    r.issue_location,
    cleanText(r.issue_location),
    "spasi dan baris kosong",
  );
  fix(
    "laporan",
    code,
    "saran tindak lanjut",
    r.issue_solution,
    cleanText(r.issue_solution),
    'isian kosong/"-" jadi kosong',
  );
  fix(
    "laporan",
    code,
    "pemangku kepentingan",
    r.issue_stakeholder,
    cleanLine(r.issue_stakeholder),
    'isian kosong/"-" jadi kosong',
  );
  if (!cleanTitle(r.title)) review("laporan", code, "judul kosong");
  if (!cleanText(r.description)) review("laporan", code, "uraian kosong");

  // Free-text category: grouped by root and spelling variant for the mapping sheet.
  if (
    r.selected_category_code === "custom" ||
    (cleanLine(r.custom_category_name) && !r.selected_category_code)
  ) {
    const text = cleanLine(r.custom_category_name) ?? "(kosong)";
    const root = String(r.main_category_code ?? "LK").startsWith("IA") ? "IA" : "LK";
    const id = `${root}|${categoryKey(text)}`;
    const g = custom.get(id) ?? { root, key: categoryKey(text), variants: new Map(), count: 0 };
    g.variants.set(text, (g.variants.get(text) ?? 0) + 1);
    g.count++;
    custom.set(id, g);
  }

  // Dates
  const occurred = fixOccurredAt(r.issue_datetime, r.created_at);
  fix(
    "laporan",
    code,
    "waktu kejadian",
    r.issue_datetime,
    occurred,
    "waktu kejadian setelah laporan dibuat",
  );

  // GPS: outside Jakarta or missing -> kelurahan centre (flagged as approximate); far from the
  // kelurahan centre -> review.
  const region = regions.get(r.region_code);
  const centre = region ? { x: region.lng, y: region.lat } : null;
  const point = parseGps(r.gps_latlon);
  if (!point || !inJakarta(point)) {
    fix(
      "laporan",
      code,
      "GPS",
      r.gps_latlon,
      centre ? `${centre.y},${centre.x} (perkiraan)` : "",
      point ? "GPS di luar Jakarta" : "GPS kosong",
    );
    if (!centre) review("laporan", code, "GPS tidak dapat diperbaiki", r.gps_latlon);
  } else if (centre && distanceKm(point, centre) > 5) {
    review(
      "laporan",
      code,
      "titik GPS > 5 km dari kelurahan laporan",
      `${distanceKm(point, centre).toFixed(1)} km dari ${region?.name}`,
    );
  }

  // Reviewer
  const status = mapStatus(r.status);
  if (status !== "submitted" && !cleanLine(r.reviewed_by_user_code)) {
    const from = reviewerFromHistory.get(code);
    if (from) fix("laporan", code, "peninjau", "", from, "peninjau diambil dari riwayat");
    else review("laporan", code, "diterima/ditolak tanpa peninjau", r.status);
  }
  if (!status) review("laporan", code, "status tidak dikenal", r.status);

  // Outside the reporter's own region: allowed, listed for information.
  const home = userRegion.get(r.user_code) ?? "";
  if (home && !String(r.region_code).startsWith(home))
    review(
      "laporan",
      code,
      "di luar wilayah pelapor (info)",
      `pelapor ${home}, laporan ${r.region_code}`,
    );

  // Likely double submissions: same reporter and title within 30 minutes.
  const key = `${r.user_code}|${cleanTitle(r.title)?.toLowerCase()}`;
  const prev = seenTitle.get(key);
  const at = new Date(r.created_at).getTime();
  if (prev && at - prev.at < 30 * 60_000)
    review("laporan", code, "kemungkinan laporan ganda", `sama dengan ${prev.code}`);
  seenTitle.set(key, { code, at });

  if (!r.is_active) review("laporan", code, "nonaktif di v1, jadi terhapus di v2 (info)", r.status);
}

// ---- Attachments: real size on disk, HEIC conversion, missing files ----
const files =
  await v1`SELECT issue_code, file_path, mime_type, file_size FROM t_issue_recorded_files ORDER BY id`;
let missing = 0;
let heic = 0;
let resized = 0;
let realBytes = 0;
for (const f of files) {
  const path = join(V1_STORAGE_DIR, f.file_path);
  const s = await stat(path).catch(() => null);
  if (!s) {
    missing++;
    review("lampiran", f.issue_code, "file tidak ada di disk", f.file_path);
    continue;
  }
  realBytes += s.size;
  if (Number(f.file_size) !== s.size) resized++;
  if (/heic|heif/i.test(f.mime_type ?? "") || /\.hei[cf]$/i.test(f.file_path)) {
    heic++;
    fix(
      "lampiran",
      f.issue_code,
      "format",
      f.file_path,
      "JPEG (asli disimpan)",
      "HEIC diubah ke JPEG",
    );
  }
}

await v1.end();

// ---- Workbook ----
const wb = new ExcelJS.Workbook();
wb.creator = "FKDM migrate-v1 audit";
const head = (ws: ExcelJS.Worksheet) => {
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1736" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
};

const summary = wb.addWorksheet("Ringkasan");
summary.columns = [
  { header: "Bagian", key: "a", width: 34 },
  { header: "Aturan / temuan", key: "b", width: 60 },
  { header: "Jumlah", key: "c", width: 12 },
];
const tally = <T>(rows: T[], by: (r: T) => string) => {
  const m = new Map<string, number>();
  for (const r of rows) m.set(by(r), (m.get(by(r)) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};
summary.addRow({ a: "Data v1", b: "pengguna", c: users.length });
summary.addRow({ a: "Data v1", b: "laporan", c: reports.length });
summary.addRow({ a: "Data v1", b: "lampiran", c: files.length });
summary.addRow({ a: "Lampiran", b: "ukuran di disk (MB)", c: Math.round(realBytes / 1048576) });
summary.addRow({
  a: "Lampiran",
  b: "ukuran tercatat berbeda dengan file (dipakai ukuran file)",
  c: resized,
});
summary.addRow({ a: "Lampiran", b: "HEIC diubah ke JPEG", c: heic });
summary.addRow({ a: "Lampiran", b: "file hilang", c: missing });
summary.addRow({ a: "Pengguna", b: "diberi email pengganti", c: placeholders });
for (const [k, n] of tally(fixes, (f) => `${f.entity}|${f.rule}`)) {
  const [a, b] = k.split("|");
  summary.addRow({ a: `Koreksi otomatis: ${a}`, b, c: n });
}
for (const [k, n] of tally(reviews, (r) => `${r.entity}|${r.issue}`)) {
  const [a, b] = k.split("|");
  summary.addRow({ a: `Perlu ditinjau: ${a}`, b, c: n });
}
head(summary);

const reviewSheet = wb.addWorksheet("Perlu ditinjau");
reviewSheet.columns = [
  { header: "Data", key: "entity", width: 12 },
  { header: "Kode", key: "code", width: 26 },
  { header: "Temuan", key: "issue", width: 44 },
  { header: "Detail", key: "detail", width: 60 },
  { header: "Keputusan", key: "decision", width: 30 },
];
reviewSheet.addRows(reviews);
head(reviewSheet);

const categories = wb.addWorksheet("Kategori custom");
categories.columns = [
  { header: "Induk", key: "root", width: 8 },
  { header: "Teks (dinormalkan)", key: "key", width: 36 },
  { header: "Variasi ejaan", key: "variants", width: 50 },
  { header: "Jumlah laporan", key: "count", width: 14 },
  { header: "Usulan kategori v2", key: "target", width: 20 },
  { header: "Catatan", key: "rule", width: 40 },
  { header: "Disetujui / ganti ke", key: "decision", width: 22 },
];
for (const g of [...custom.values()].sort((a, b) => b.count - a.count)) {
  const m = mapCustomCategory(g.key);
  categories.addRow({
    root: g.root,
    key: g.key,
    variants: [...g.variants].map(([t, n]) => `${t} (${n})`).join("; "),
    count: g.count,
    target: m.target === TEST_CATEGORY ? "UJI (data uji coba, tidak dimigrasikan)" : m.target,
    rule: m.fallback ? "tidak ada aturan cocok, jadi Monitoring Wilayah" : "",
  });
}
head(categories);

const fixSheet = wb.addWorksheet("Koreksi otomatis");
fixSheet.columns = [
  { header: "Data", key: "entity", width: 12 },
  { header: "Kode", key: "code", width: 26 },
  { header: "Kolom", key: "field", width: 20 },
  { header: "Sebelum", key: "before", width: 50 },
  { header: "Sesudah", key: "after", width: 50 },
  { header: "Aturan", key: "rule", width: 36 },
];
// Long free text is cut in the sheet; the migration applies the full value.
const cut = (s: string) => (s.length > 300 ? `${s.slice(0, 300)}…` : s);
fixSheet.addRows(fixes.map((f) => ({ ...f, before: cut(f.before), after: cut(f.after) })));
head(fixSheet);

await wb.xlsx.writeFile(out);
console.log(`users ${users.length}, reports ${reports.length}, files ${files.length}`);
console.log(
  `automatic fixes ${fixes.length}, to review ${reviews.length}, custom category groups ${custom.size}`,
);
for (const [k, n] of tally(reviews, (r) => `${r.entity}: ${r.issue}`))
  console.log(`  review  ${String(n).padStart(5)}  ${k}`);
for (const [k, n] of tally(fixes, (f) => `${f.entity}: ${f.rule}`))
  console.log(`  fix     ${String(n).padStart(5)}  ${k}`);
