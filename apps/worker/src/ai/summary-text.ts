// Turning a week's facts into text: the AI analysis prompt, a plain template when there is no AI,
// and cleanup of what the model returns. Pure, so it is tested without a database or API.
import { type WeeklyAnalysis, type WeeklySummary, weeklyAnalysis } from "@fkdm/shared";

export type Facts = NonNullable<WeeklySummary["facts"]>;

const pct = (n: number) => `${String(Math.abs(n)).replace(".", ",")}%`;

/** A few factual sentences, used when no AI key is set or the AI call fails. */
export function templateSummary(f: Facts, scopeName: string): string {
  if (!f.total)
    return f.previousTotal
      ? `Tidak ada laporan masuk di ${scopeName} sepanjang pekan, turun dari ${f.previousTotal} laporan pada pekan sebelumnya.`
      : `Tidak ada laporan masuk di ${scopeName} sepanjang pekan, sama seperti pekan sebelumnya.`;
  const s: string[] = [];
  if (!f.previousTotal)
    s.push(
      `Sepanjang pekan masuk ${f.total} laporan di ${scopeName}, sedangkan pekan sebelumnya tidak ada laporan.`,
    );
  else if (!f.changePercent)
    s.push(
      `Sepanjang pekan masuk ${f.total} laporan di ${scopeName}, sama dengan pekan sebelumnya.`,
    );
  else
    s.push(
      `Sepanjang pekan masuk ${f.total} laporan di ${scopeName}, ${f.changePercent > 0 ? "naik" : "turun"} ${pct(f.changePercent)} dari ${f.previousTotal} laporan pada pekan sebelumnya.`,
    );
  const cat = f.topCategories[0];
  if (cat) s.push(`Kategori terbanyak adalah ${cat.name} (${cat.count} laporan).`);
  const region = f.topRegions[0];
  if (region)
    s.push(`Wilayah dengan laporan terbanyak adalah ${region.name} (${region.count} laporan).`);
  if (f.urgent) s.push(`Ada ${f.urgent} laporan mendesak yang perlu perhatian.`);
  const waiting = f.total - f.accepted - f.rejected;
  s.push(
    waiting === f.total
      ? "Semua laporan masih menunggu tinjauan petugas."
      : `Dari jumlah itu, ${f.accepted} diterima, ${f.rejected} ditolak, dan ${waiting} masih menunggu tinjauan.`,
  );
  return s.join(" ");
}

/** Everything the analysis is written from: computed here, the model only interprets it. */
export type DeepFacts = Facts & {
  scope: string;
  week: { start: string; end: string };
  /** The four weeks before and this one, oldest first. */
  trend: { weekStart: string; total: number }[];
  perDay: { day: string; count: number }[];
  /** `usual`/`spread`: weekly mean and standard deviation over the 12 weeks before. */
  fields: Group[];
  regions: Group[];
  /** When incidents happened (WIB). */
  timing: {
    peakDay: string | null;
    peakHour: number | null;
    nightShare: number;
    weekendShare: number;
  };
  review: {
    waitingNow: number;
    lateNow: number;
    urgentWaitingNow: number;
    medianHours: number | null;
  };
  reporters: { active: number; new: number };
  /** Frequent phrases this week that were not frequent in the four weeks before. */
  emergingKeywords: string[];
  /** District/field pairs well above their usual weekly count (early-warning page). */
  signals: { district: string; field: string; recent: number; usual: number; level: string }[];
  /** Places reported again and again over the last four weeks (200 m clusters). */
  hotspots: {
    place: string;
    count: number;
    weeks: number;
    field: string | null;
    codes: string[];
  }[];
  alertness: { score: number; level: string };
  /** Weeks behind `usual` and `spread` (so "12 pekan" in the text is a known number). */
  baselineWeeks: number;
  /** This week's reports without their text: what happened where and when. */
  reports: {
    code: string;
    day: string;
    hour: number;
    place: string;
    field: string;
    category: string;
    urgent: boolean;
    keywords: string[];
  }[];
  /** Last week's analysis, to judge what got better or worse. */
  previousWeek: { issues: string[]; actions: string[] } | null;
  /** Agencies (instansi) registered for this region, to name who acts. */
  agencies: { name: string; categories: string[] }[];
};

type Group = {
  name: string;
  count: number;
  previous: number;
  urgent: number;
  usual: number;
  spread: number;
};

export const ANALYSIS_SYSTEM_PROMPT = `Kamu analis senior kewaspadaan dini untuk Forum Kewaspadaan Dini Masyarakat (FKDM) Provinsi DKI Jakarta.
Tugasmu menulis analisis mingguan yang tajam dan berguna bagi petugas wilayah dan pimpinan, dari data laporan masyarakat yang diberikan.

Prinsip:
- Gunakan HANYA angka dan fakta dari data. Jangan menghitung ulang, jangan mengarang angka, jangan menebak sebab yang tidak didukung data. Setiap angka yang kamu tulis harus ada di data. Bila ada dugaan, tulis sebagai kemungkinan ("kemungkinan", "perlu dicek").
- Bandingkan dengan pekan sebelumnya dan dengan kebiasaan 12 pekan (usual = rata-rata per pekan, spread = simpangan). Naik jauh di atas usual + spread adalah lonjakan; naik sedikit dari pekan lalu tetapi masih dalam kebiasaan bukan lonjakan.
- Prioritaskan yang berisiko bagi ketertiban dan keamanan: laporan mendesak, lonjakan per kecamatan dan bidang, titik rawan berulang (lokasi yang dilaporkan lagi dalam beberapa pekan), kata kunci yang baru muncul, laporan yang lewat tenggat tinjauan.
- Pahami kejadian dari daftar laporan (kode, hari, jam, lokasi, bidang, kategori, kata kunci). Sebut kode laporan sebagai bukti, hanya kode yang ada di data.
- Tindak lanjut pekan lalu: untuk tiap isu atau tindakan pekan lalu (bila ada), nilai dengan angka pekan ini apakah membaik, tetap, memburuk, atau selesai, dan sebut angkanya.
- Tindakan: konkret, menyebut lokasi, dan pelaksana. Bila ada daftar instansi, pelaksana HARUS salah satu nama instansi itu atau null (koordinasi petugas FKDM). Bila tidak ada daftar instansi, sebut jenis instansinya secara umum atau null.
- Cuplikan laporan (bila ada) sudah disamarkan; jangan mengutip kata demi kata, jangan menyebut nama orang, nomor, atau alamat rinci.
- Bahasa Indonesia formal, lugas, tanpa basa-basi, tanpa markdown, tanpa emoji, tanpa tanda pisah panjang.
- Tingkat kewaspadaan: pakai tingkat dari skor sistem sebagai dasar; boleh dinaikkan satu tingkat bila ada alasan kuat dari data, dan jelaskan alasannya dengan bahasa biasa.
- Jangan pernah menyebut nama field JSON (seperti alertness, usual, spread, signals) di dalam teks; tulis maknanya.

Jawab HANYA dengan satu objek JSON valid berformat persis:
{
  "headline": "satu kalimat inti pekan ini",
  "level": "normal | waspada | siaga | awas",
  "levelReason": "1-2 kalimat alasan tingkat kewaspadaan",
  "summary": "ringkasan eksekutif 3-4 kalimat",
  "trend": "2-3 kalimat tentang jumlah laporan, perubahan dari pekan lalu, dan perbandingan dengan kebiasaan",
  "issues": [{"title": "isu menonjol", "detail": "1-2 kalimat penjelasan", "evidence": "angka pendukung", "codes": ["KODE"]}],
  "regions": [{"name": "nama wilayah", "note": "mengapa perlu perhatian"}],
  "timing": "1-2 kalimat pola waktu kejadian",
  "response": "1-2 kalimat kinerja tinjauan petugas (antrean, keterlambatan, kecepatan)",
  "signals": ["sinyal dini kecil yang perlu dipantau"],
  "followUp": [{"item": "isu atau tindakan pekan lalu", "status": "membaik | tetap | memburuk | selesai", "note": "1 kalimat dengan angka pekan ini"}],
  "actions": [{"action": "langkah tindak lanjut konkret", "owner": "nama instansi atau null", "location": "kelurahan/kecamatan atau null", "evidence": ["KODE"]}]
}
issues maksimal 4, regions maksimal 4, signals maksimal 3 (boleh kosong), followUp maksimal 5 (kosong bila tidak ada pekan lalu), actions 2-4.`;

export function analysisPrompt(input: {
  facts: DeepFacts;
  excerpts: string[];
  previous: string | null;
}) {
  return [
    `Data pekan ${input.facts.week.start} sampai ${input.facts.week.end} (Senin sampai Minggu, WIB) untuk wilayah ${input.facts.scope}, dalam JSON:`,
    JSON.stringify(input.facts),
    input.excerpts.length
      ? `Cuplikan laporan terbaru dari bidang terbanyak (sudah disamarkan, jangan dikutip):\n${input.excerpts.map((e) => `- ${e}`).join("\n")}`
      : "Tanpa cuplikan laporan (hanya data agregat).",
    input.previous
      ? `Ringkasan pekan lalu (untuk kesinambungan, jangan diulang): ${input.previous}`
      : "Belum ada ringkasan pekan lalu.",
    "Tulis analisis dalam JSON sesuai format.",
  ].join("\n\n");
}

/** What the answer is checked against: report codes and agency names in the data. */
export type AnswerContext = { codes: Set<string>; owners: string[] };

/**
 * The model's JSON as a validated analysis (long dashes and markdown removed), or null. Report
 * codes not in the data are dropped, an owner outside the agency list becomes null, and the plain
 * recommendation list is derived from the actions.
 */
export function parseAnalysis(text: string, ctx?: AnswerContext): WeeklyAnalysis | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  const clean = (v: unknown): unknown =>
    typeof v === "string"
      ? cleanSummary(v)
      : Array.isArray(v)
        ? v.map(clean)
        : v && typeof v === "object"
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]))
          : v;
  const cleaned = clean(raw) as Record<string, unknown>;
  const actions = Array.isArray(cleaned.actions) ? cleaned.actions : [];
  if (!Array.isArray(cleaned.recommendations) || !cleaned.recommendations.length)
    cleaned.recommendations = actions
      .map((a) => (a && typeof a === "object" ? (a as { action?: unknown }).action : null))
      .filter((a): a is string => typeof a === "string" && !!a);
  const parsed = weeklyAnalysis.safeParse(cleaned);
  if (!parsed.success) return null;
  if (!ctx) return parsed.data;
  const codes = (list: string[]) =>
    [...new Set(list.map((c) => c.trim().toUpperCase()))].filter((c) => ctx.codes.has(c));
  const owner = (o: string | null) => {
    if (!o || o.toLowerCase() === "null") return null;
    if (!ctx.owners.length) return o;
    return ctx.owners.find((n) => n.toLowerCase() === o.toLowerCase()) ?? null;
  };
  return {
    ...parsed.data,
    issues: parsed.data.issues.map((i) => ({ ...i, codes: codes(i.codes) })),
    actions: parsed.data.actions.map((a) => ({
      ...a,
      owner: owner(a.owner),
      location: a.location && a.location.toLowerCase() !== "null" ? a.location : null,
      evidence: codes(a.evidence),
    })),
  };
}

// Numbers as written in Indonesian text: "1.234" thousands, "12,5" decimals.
const NUMBER = /\d+(?:[.,]\d+)*/g;
// Report codes (FK-XXXX-XXXX) are left out; dates such as 2026-01-25 stay numbers.
const CODE = /\b[A-Z]{2,}(?:-[A-Z0-9]+)+\b/g;
const toNumber = (raw: string) =>
  /^\d{1,3}(\.\d{3})+$/.test(raw) ? Number(raw.replaceAll(".", "")) : Number(raw.replace(",", "."));

/** Every number in a value (also inside strings, such as dates). */
function numbersIn(value: unknown, out: number[] = []): number[] {
  if (typeof value === "number") out.push(Math.abs(value));
  else if (typeof value === "string")
    for (const m of value.replace(CODE, " ").matchAll(NUMBER)) out.push(toNumber(m[0]));
  else if (Array.isArray(value)) for (const v of value) numbersIn(v, out);
  else if (value && typeof value === "object")
    for (const v of Object.values(value)) numbersIn(v, out);
  return out;
}

/**
 * Numbers in the analysis text that are not in the data (rounding allowed). Small numbers (up to
 * 7: days, "dua pekan", list sizes) and clock hours pass, as they are too common to tell.
 */
export function unknownNumbers(a: WeeklyAnalysis, facts: unknown): string[] {
  const known = numbersIn(facts);
  const text = [
    a.headline,
    a.levelReason,
    a.summary,
    a.trend,
    a.timing,
    a.response,
    ...a.issues.flatMap((i) => [i.title, i.detail, i.evidence]),
    ...a.regions.map((r) => r.note),
    ...a.signals,
    ...a.followUp.map((f) => f.note),
    ...a.actions.map((x) => x.action),
  ].join(" ");
  const found = new Set<string>();
  for (const m of text.replace(CODE, " ").matchAll(NUMBER)) {
    const n = toNumber(m[0]);
    if (Number.isNaN(n) || n <= 7 || n === 24) continue;
    if (known.some((k) => Math.abs(k - n) <= 0.5 || Math.abs(Math.round(k * 10) / 10 - n) < 0.05))
      continue;
    found.add(m[0]);
  }
  return [...found];
}

/** Asks the model once to fix its answer: the format, or numbers that are not in the data. */
export function repairPrompt(answer: string, problem: string) {
  return `Jawabanmu sebelumnya:\n${answer.slice(0, 12000)}\n\nMasalah: ${problem}\nPerbaiki dan jawab ulang HANYA dengan satu objek JSON valid sesuai format, memakai angka yang ada di data saja.`;
}

/** Plain text even if the model adds markdown or long dashes anyway. */
export function cleanSummary(text: string) {
  return text
    .replace(/^\s*#+\s*/gm, "")
    .replace(/\*\*(.+?)\*\*/gs, "$1")
    .replace(/(?<!\w)\*(.+?)\*(?!\w)/gs, "$1")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}
