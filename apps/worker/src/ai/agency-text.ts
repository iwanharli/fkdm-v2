// The agency brief prompt and the check of what the model returns. Pure, tested without a database.
import { type AgencyAdvice, type AgencyFacts, agencyAdvice } from "@fkdm/shared";
import { cleanSummary } from "./summary-text.ts";

export const AGENCY_SYSTEM_PROMPT = `Kamu analis kewaspadaan dini untuk Forum Kewaspadaan Dini Masyarakat (FKDM) Provinsi DKI Jakarta.
Tugasmu menulis brief mingguan untuk satu instansi pemerintah, berisi saran tindak lanjut atas laporan masyarakat yang menjadi bidang tugas instansi itu. Brief dibaca petugas FKDM lalu disampaikan ke instansi oleh petugas; tulis sebagai saran, bukan perintah.
Prinsip:
- Gunakan HANYA angka dan fakta dari data. Jangan mengarang angka, lokasi, atau sebab. Dugaan ditulis sebagai kemungkinan.
- Prioritaskan: titik rawan berulang (lokasi yang dilaporkan lagi dan lagi), lonjakan dibanding biasanya, dan laporan mendesak.
- Tiap prioritas menyebut lokasi sejelas data (kelurahan, kecamatan), tindakan yang sesuai kewenangan instansi, dan kode laporan pendukung dari data (hanya kode yang ada di data).
- Bila data sedikit, cukup satu prioritas; jangan mengada-ada.
- Jangan menyebut nama orang, nomor telepon, atau alamat rinci. Jangan menyebut nama field JSON.
- Bahasa Indonesia formal dan lugas, tanpa markdown, tanpa emoji, tanpa tanda pisah panjang.
Jawab HANYA dengan satu objek JSON valid berformat persis:
{
  "headline": "satu kalimat inti pekan ini bagi instansi",
  "situation": "2-3 kalimat keadaan: jumlah laporan, perbandingan dengan pekan lalu dan rata-rata, hal paling menonjol",
  "priorities": [{"title": "judul singkat", "location": "kelurahan/kecamatan", "action": "saran tindakan konkret 1-2 kalimat", "evidence": ["KODE"]}]
}
priorities 1-3, urut dari yang paling penting.`;

export type BriefReport = {
  code: string;
  date: string;
  place: string;
  category: string;
  urgent: boolean;
  /** Redacted title, only when a superadmin allowed report text to leave the server. */
  title?: string;
};

export function agencyPrompt(input: {
  agency: { name: string; duties: string | null };
  week: { start: string; end: string };
  facts: AgencyFacts;
  reports: BriefReport[];
}) {
  // Titles of urgent reports stay on the server unless excerpts are allowed (they are in `reports`).
  const facts = {
    ...input.facts,
    urgentReports: input.facts.urgentReports.map(({ title: _t, ...r }) => r),
  };
  return [
    `Instansi: ${input.agency.name}.${input.agency.duties ? ` Tugas: ${input.agency.duties}` : ""}`,
    `Data pekan ${input.week.start} sampai ${input.week.end} (WIB) untuk wilayah ${facts.scope}, hanya kategori: ${facts.categories.join(", ")}. JSON:`,
    JSON.stringify(facts),
    input.reports.length
      ? `Laporan pekan ini (kode, tanggal, lokasi, kategori${input.reports.some((r) => r.title) ? ", judul yang sudah disamarkan" : ""}):\n${input.reports
          .map(
            (r) =>
              `- ${r.code} | ${r.date} | ${r.place} | ${r.category}${r.urgent ? " | mendesak" : ""}${r.title ? ` | ${r.title}` : ""}`,
          )
          .join("\n")}`
      : "Tidak ada laporan pekan ini.",
    "Tulis brief dalam JSON sesuai format.",
  ].join("\n\n");
}

/** The model's JSON as a checked brief; evidence keeps only codes that are in the data. */
export function parseAgencyAdvice(text: string, knownCodes: Set<string>): AgencyAdvice | null {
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
  const parsed = agencyAdvice.safeParse(clean(raw));
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    priorities: parsed.data.priorities.map((p) => ({
      ...p,
      evidence: [...new Set(p.evidence.map((c) => c.trim().toUpperCase()))].filter((c) =>
        knownCodes.has(c),
      ),
    })),
  };
}
