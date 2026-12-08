import { existsSync, readFileSync } from "node:fs";
// Data clean-up rules applied to v1 values before they enter v2. Pure functions: the audit
// (src/audit.ts) reports what they change, the migration (src/index.ts) applies them.

// Account decisions name real people, so they live outside the (public) repository:
// V1_ACCOUNT_RULES points at a JSON file {"test": [codes], "merge": {"oldCode": "newCode"}}.
const accountRules: { test?: string[]; merge?: Record<string, string> } = (() => {
  const file = process.env.V1_ACCOUNT_RULES;
  return file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
})();

// Shared with the API so a migrated account is judged by the same rules as a new one.
export { NO_EMAIL_DOMAIN, normalizePhone, placeholderEmail } from "@fkdm/shared";

const ZERO_WIDTH = /[​-‍﻿]/g;
// Control characters except tab and newline.
// biome-ignore lint/suspicious/noControlCharactersInRegex: stripping them is the point
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;

/** One-line text: no control/zero-width characters, single spaces. */
export function cleanLine(v: string | null | undefined): string | null {
  const t = v?.replace(ZERO_WIDTH, "").replace(CONTROL, " ").replace(/\s+/g, " ").trim();
  return t && t !== "-" ? t : null;
}

/** Multi-line text: trims each line, at most one blank line between paragraphs. */
export function cleanText(v: string | null | undefined): string | null {
  const t = v
    ?.replace(/\r\n?/g, "\n")
    .replace(ZERO_WIDTH, "")
    .replace(CONTROL, " ")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return t && t !== "-" ? t : null;
}

const capitalise = (w: string) => (w ? w[0]?.toUpperCase() + w.slice(1).toLowerCase() : w);

/** Names typed in all capitals or all lower case become "Title Case"; mixed case is kept. */
export function cleanName(v: string | null | undefined): string | null {
  const t = cleanLine(v);
  if (!t) return null;
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t
    .split(" ")
    .map((w) =>
      w
        .split(/([-'.])/)
        .map(capitalise)
        .join(""),
    )
    .join(" ");
}

/** Titles: single spaces, first letter capital; all-capital titles become sentence case. */
export function cleanTitle(v: string | null | undefined): string | null {
  let t = cleanLine(v);
  if (!t) return null;
  if (t.length > 8 && t === t.toUpperCase() && /[A-Z]/.test(t)) t = t.toLowerCase();
  return t[0]?.toUpperCase() + t.slice(1);
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;

/** Lower-case, trimmed email, or null when missing or malformed. */
export function normalizeEmail(v: string | null | undefined): string | null {
  const t = v?.trim().toLowerCase();
  return t && EMAIL.test(t) ? t : null;
}

/** Jakarta bounding box, including the Thousand Islands (Kepulauan Seribu). */
export function inJakarta(p: { x: number; y: number }): boolean {
  return p.y >= -6.4 && p.y <= -5.1 && p.x >= 106.3 && p.x <= 107.1;
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.y - a.y) * rad;
  const dLng = (b.x - a.x) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.y * rad) * Math.cos(b.y * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The time a report happened can not be later than when it was filed (one day of slack). */
export function fixOccurredAt(occurredAt: Date, createdAt: Date): Date {
  return occurredAt.getTime() > createdAt.getTime() + 86_400_000 ? createdAt : occurredAt;
}

/** Collapses spelling variants of a free-text category: "MONITORING  wilayah" -> "monitoring wilayah". */
export const categoryKey = (v: string) => cleanLine(v)?.toLowerCase() ?? "";

type CategoryRule = { target: string; pattern: RegExp };

/** Marks a free-text category as test data: such reports are not migrated as real reports. */
export const TEST_CATEGORY = "UJI";

/**
 * Mapping of v1 free-text ("custom") categories, written after reading all 961 variants (Dec 2026).
 * Order matters, first match wins: test entries, then the subject of the activity (a "monitoring
 * posyandu" is Kesra), then plain area monitoring (LK-MON). Place names that look like keywords
 * (Jembatan Lima, Tamansari, Kali Angke) are excluded by the patterns.
 * Seksi scope follows the v2 descriptions: Pemerintah = administration, order (ketertiban),
 * duty rosters, meetings, official visits; Kesra = health, social, religion, education, sport,
 * culture; Kesbang = security, early warning, politics, drugs, disasters and fires;
 * Ekbang = environment, infrastructure, utilities, economy.
 */
export const CUSTOM_CATEGORY_RULES: CategoryRule[] = [
  { target: TEST_CATEGORY, pattern: /^(tes|test|test2|test lagi|test akun|tes website|trial)$/ },
  {
    target: "LK-KESBANG",
    pattern:
      /narkob|narkotik|\bbnn|bersinar|p4gn|tramadol|tawuran|perkelahian|pertikaian|nongkrong|pembubaran|unjuk rasa|unras|demontrasi|aksi pedagang|kamtib|kambtib|kantib|kantimas|keaman|kemanan|keamaman|athg|cipkon|cipta kond|siskam|deteksi dini|kewaspadaan|wasperda|politik|kominda|\bbais\b|kesbang|preventif|kejahatan|konvoi|jakmania|persija|mayat|jenazah|meninggal di tempat|\blaka|kecelakaan|keselamatan|kebakaran|pemadam(?!an)|hidran|jaya 65|bencana|siaga|gempa|odgj|homeless|anak hilang|kenakalan|\bapel\b|3 pilar|tiga pilar|kapolsek|wakapolsek|polsek|kapolda|kodim|linmas|pam swakarsa|jaring|kryd|tampan|antisipasi|pengawasan orang tua/,
  },
  {
    target: "LK-KESRA",
    pattern:
      /keseh|keaeh|sehat|posyandu|pos yandu|poyandu|posbindu|pos bindu|pobindu|pospindu|\bpsn\b|jentik|jumantik|nyamuk|\bdbd\b|\btbc\b|stunting|balita|lansia|lasia|\bckg\b|puskesmas|pustu|vaksin|rabies|hewan peliharaan|bpjs|bansos|\bpkh\b|perlinsos|\bsosial\b|soial|kemasyarakatan|kesra|kesejahteraan|kemanusiaan|bedah rum|beda rume|renovasi rum|renovasi rmh|bazis|baznas|kursi roda|disabil|sembako|pangan|\bmbg\b|bergizi|makan|\bpmt\b|agama|keagaa|keagama|maulid|pengajian|majelis|majlis|taklim|yasin|tahlil|dzikir|shalawat|sholawat|santri|ulama|mushola|masjid|gereja|walimatus|religi|\bdoa\b|pendidik|sekolah|paud|olah ?raga|senam|soccer|futsal|kepemudaan|taruna|sumpah pemuda|pahlawan|kesenian|seni|budaya|betawi|benyamin|\bsilat\b|\bpkk\b|pertin pkk|dasawisma|kematian|meninggal|lahiran|prolanis|stbm|wc komunal|pengangguran|perempua|kekerasan|charity|santunan|jumat berkah|penyakit|pmi|ketenagakerjaan|penimbangan balita|abc|pesantren/,
  },
  {
    target: "LK-EKBANG",
    pattern:
      /lingkung|lungkungan|kebersih|lebersih|sampah|pilah|saluran|salurna|\bgot\b|gorong|drainase|u-?di|u ditch|lumpur|sedimen|kali apuran|setpel kali|waduk|normalisasi|banjir|\bsda\b|tata air|irigasi|aspal|pengurukan|perbaikan jalan|jalan berlubang|fasilitas|prasarana|trotoar|pju|penerangan|lampu|listrik|\bpln\b|kabel|\btiang\b|gardu|telcom|biznet|pipa|\bpam\b|palija|air bersih|krisi air|meteran air|pohon|penopingan|\btaman\b(?!\s?sari)|pembuatan taman|pertamanan|bidang lh|ekbang|ekonomi|pasar|umkm|kuliner|culinary|culinery|bazaar|perbaikan jembatan|sheetpile|turap|\btol\b|pembebasan lahan|pembangunan|pembagunan|pemasangan|perbaikan|renovasi|penataan|mural|kerja ?bakti|kerja bhakti|gotong royong|gerebek|grebeg|gergeb|\bk3\b|jumling|ppsu|panen|unggas|\bular\b|\bdipo\b|pembuangan|strip ban|bangunan liar|pembongkaran|reklame|pengerjaan/,
  },
  {
    target: "LK-PEM",
    pattern:
      /pemerint|administr|\bktp\b|pajak|\bikd\b|kependudukan|ducapil|\bbps\b|pertanahan|pelayanan|rapat|rapet|rakor|raker|rakerda|rakorwil|koordinasi|kordinasi|konsolidasi|musyawarah|mediasi|piket|fiket|posko|kunjungan|gubernur|walikota|wali kota|wakil presiden|\bbumn\b|forkopimko|reses|\bdprd?\b|anggota dewan|aspirasi|zoom|meeting|undangan|silatu|silatul|silaur|ngopi bareng|arisan|organisasi|\blmk\b|peresmian|launching|program|ingub|sos-per|hukum|posbakum|advokasi|pelatihan|sosialisasi|sisialusasi|sosilisasi|sosoalisasi|upacara|pancasila|trantibum|ketertib|penertiban|\bpkl\b|parkir|lalu lintas|macet|penutupan|keindahan|nobar|nonton|konser|keramaian|survei|survey|purna tugas|\bpaw\b|pemilihan ketua|aduan|pengaduan|\bcrm\b|tindak ?lanjut|menindak|humas|kampung|disorda|forum|pemberian|pihak kelurahan|rakoord/,
  },
  {
    target: "LK-MON",
    pattern:
      /monit|moni|nitoring|monwil|pemantau|pemnatau|pantau|patroli|jaga wilayah|menjaga wilayah|wilayah|kewilayah|lingkar|perbatasan|sambang|situasi|kondisi|kondusif|\baman\b|standar|laporan|informasi|peristiwa|kejadian|temuan|aktivitas|kegiatan|giat|masyarakat|warga|fkdm|lainnya|non masalah|tidak ada|^nol$|^-$|harus|agar|rutin|malam|dini hari|perbaikan|peresmian|persiapan|pemasangan|kunjungan|sifat|masalah khusus|pos jaga/,
  },
];

/**
 * Category for a v1 free-text category. Every text gets one: what no subject rule claims is
 * plain area monitoring (fallback: true, listed in the audit so it can be checked).
 */
export function mapCustomCategory(text: string): { target: string; fallback: boolean } {
  const key = categoryKey(text);
  const hit = CUSTOM_CATEGORY_RULES.find((r) => r.pattern.test(key));
  return hit ? { target: hit.target, fallback: false } : { target: "LK-MON", fallback: true };
}

/**
 * v1 accounts made for testing (checked by hand, Dec 2026). They are migrated but marked deleted
 * and suspended, together with their reports, so nothing is lost for the audit trail.
 */
export const TEST_ACCOUNTS = new Set<string>(accountRules.test ?? []);

// A whole field that is just "test"/"tes" (optionally numbered), or a phrase that only appears in
// trial submissions. Real activities such as "tes urine" or "cek kesehatan" do not match.
const TEST_TEXT =
  /^(test|tes)\s*\d*$|test (by )?system|\btest? (pelaporan|pembuatan laporan|mencoba|laporan)\b/;

/** A report written only to try the application. */
export function isTestReport(title: string | null, description: string | null): boolean {
  return [title, description].some((t) => TEST_TEXT.test(cleanLine(t)?.toLowerCase() ?? ""));
}

/**
 * Duplicate v1 accounts of province-level pelapor (checked by hand, Dec 2026): old code -> the
 * account they use now. Reports, timeline, notifications and tags move to the new account; the
 * old one is kept for the audit trail, marked deleted and suspended.
 */
export const MERGE_ACCOUNTS = new Map<string, string>(
  Object.entries(accountRules.merge ?? {}),
);

/** Kept in v2 for the audit trail only: test accounts and merged duplicates. */
export const isRetiredAccount = (code: string) =>
  TEST_ACCOUNTS.has(code) || MERGE_ACCOUNTS.has(code);
