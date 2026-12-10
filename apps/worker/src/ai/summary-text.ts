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
  fields: { name: string; count: number; previous: number; urgent: number }[];
  regions: { name: string; count: number; previous: number; urgent: number }[];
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
  hotspots: { place: string; count: number; weeks: number; field: string | null }[];
  alertness: { score: number; level: string };
};

export const ANALYSIS_SYSTEM_PROMPT = `Kamu analis senior kewaspadaan dini untuk Forum Kewaspadaan Dini Masyarakat (FKDM) Provinsi DKI Jakarta.
Tugasmu menulis analisis mingguan yang tajam dan berguna bagi petugas wilayah dan pimpinan, dari data agregat laporan masyarakat yang diberikan.

Prinsip:
- Gunakan HANYA angka dan fakta dari data. Jangan menghitung ulang, jangan mengarang angka, jangan menebak sebab yang tidak didukung data. Bila ada dugaan, tulis sebagai kemungkinan ("kemungkinan", "perlu dicek").
- Bandingkan dengan pekan sebelumnya dan tren 4 pekan; sebut arah dan besarnya perubahan.
- Prioritaskan yang berisiko bagi ketertiban dan keamanan: laporan mendesak, lonjakan per kecamatan dan bidang, titik rawan berulang (lokasi yang dilaporkan lagi dalam beberapa pekan), kata kunci yang baru muncul, laporan yang lewat tenggat tinjauan.
- Cuplikan laporan (bila ada) sudah disamarkan; jangan mengutip kata demi kata, jangan menyebut nama orang, nomor, atau alamat rinci.
- Bahasa Indonesia formal, lugas, tanpa basa-basi, tanpa markdown, tanpa emoji, tanpa tanda pisah panjang.
- Rekomendasi harus konkret dan bisa dikerjakan petugas FKDM (koordinasi dengan pihak terkait, patroli/pemantauan di wilayah dan jam tertentu, sosialisasi, percepatan tinjauan), sebut wilayah atau bidangnya.
- Tingkat kewaspadaan: pakai "alertness.level" dari data sebagai dasar; boleh dinaikkan satu tingkat bila ada alasan kuat dari data, dan jelaskan alasannya dengan bahasa biasa.
- Jangan pernah menyebut nama field JSON (seperti alertness.level, review, signals) di dalam teks; tulis maknanya.

Jawab HANYA dengan satu objek JSON valid berformat persis:
{
  "headline": "satu kalimat inti pekan ini",
  "level": "normal | waspada | siaga | awas",
  "levelReason": "1-2 kalimat alasan tingkat kewaspadaan",
  "summary": "ringkasan eksekutif 3-4 kalimat",
  "trend": "2-3 kalimat tentang jumlah laporan, perubahan dari pekan lalu, dan tren 4 pekan",
  "issues": [{"title": "isu menonjol", "detail": "1-2 kalimat penjelasan", "evidence": "angka pendukung"}],
  "regions": [{"name": "nama wilayah", "note": "mengapa perlu perhatian"}],
  "timing": "1-2 kalimat pola waktu kejadian",
  "response": "1-2 kalimat kinerja tinjauan petugas (antrean, keterlambatan, kecepatan)",
  "signals": ["sinyal dini kecil yang perlu dipantau"],
  "recommendations": ["langkah tindak lanjut konkret"]
}
issues maksimal 4, regions maksimal 4, signals maksimal 3 (boleh kosong), recommendations 2-4.`;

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

/** The model's JSON as a validated analysis (long dashes and markdown removed), or null. */
export function parseAnalysis(text: string): WeeklyAnalysis | null {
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
  const parsed = weeklyAnalysis.safeParse(clean(raw));
  return parsed.success ? parsed.data : null;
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
