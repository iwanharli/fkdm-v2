// Naming issues: what the AI is told, how its answer is checked, and the plain template used
// without AI. Pure, tested without a database. Several issues go in one call to save cost.
import { z } from "@fkdm/shared";
import { cleanSummary } from "../ai/summary-text.ts";

/** What an issue is named from: computed by the system, never raw report text unless allowed. */
export type IssueFacts = {
  key: string;
  field: string;
  /** Its reports are filed under a threat category (Informasi Awal or a v1 threat field). */
  threatCategory: boolean;
  size: number;
  urgent: number;
  first: string;
  last: string;
  categories: { name: string; count: number }[];
  places: { name: string; count: number }[];
  /** Phrases shared by two or more of its reports. */
  phrases: string[];
  /** Redacted excerpts, only when a superadmin allowed report text to be sent. */
  excerpts: string[];
};

const text = (max: number) => z.string().trim().min(1).max(max);
export const ISSUE_KINDS = ["gangguan", "kegiatan", "rutin"] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];

const named = z.object({
  key: z.string(),
  kind: z.enum(ISSUE_KINDS),
  title: text(110),
  summary: text(400),
  actors: z.array(text(40)).max(3).default([]),
  aspects: z.array(text(40)).max(4).default([]),
});
export type IssueName = z.infer<typeof named>;

export const ISSUE_SYSTEM_PROMPT = `Kamu analis kewaspadaan dini Forum Kewaspadaan Dini Masyarakat (FKDM) DKI Jakarta.
Kamu menerima beberapa isu. Tiap isu adalah sekumpulan laporan masyarakat yang mirip, sudah dikelompokkan sistem, lengkap dengan bidang, kategori, wilayah, jumlah, dan frasa yang sering muncul.
Untuk tiap isu tulis:
- kind: "gangguan" bila ada masalah, ancaman, atau risiko bagi ketertiban, keamanan, keselamatan, atau kesejahteraan warga yang perlu ditindaklanjuti; "kegiatan" bila berupa acara atau kegiatan warga/pemerintah tanpa gangguan (misalnya posyandu, kerja bakti, peringatan hari besar); "rutin" bila berupa laporan pemantauan rutin yang menyatakan wilayah aman dan kondusif.
- title: judul isu yang jelas dan spesifik, gaya judul berita singkat (maksimal 12 kata), menyebut inti masalah dan wilayah utamanya.
- summary: 1-2 kalimat: apa yang dilaporkan, di mana, sejak kapan, berapa laporan, dan bila ada, yang mendesak.
- actors: maksimal 3 pihak yang terlibat dalam istilah umum (misalnya warga, pelajar, pedagang, ormas, pengemudi ojek, aparat). Jangan pernah menyebut nama orang.
- aspects: maksimal 4 aspek isu dalam 1-3 kata (misalnya ketertiban umum, keselamatan jalan, sanitasi).
Gunakan HANYA fakta dari data. Jangan mengarang angka, nama, atau sebab. Bahasa Indonesia formal dan lugas, tanpa markdown, tanpa emoji, tanpa tanda pisah panjang.
Jawab HANYA dengan satu objek JSON: {"issues": [{"key": "...", "kind": "gangguan | kegiatan | rutin", "title": "...", "summary": "...", "actors": ["..."], "aspects": ["..."]}]} dengan satu entri untuk setiap key yang diberikan.`;

export function issuePrompt(list: IssueFacts[]) {
  return `Isu yang perlu dinamai, dalam JSON:\n${JSON.stringify(list)}\n\nTulis nama tiap isu dalam JSON sesuai format.`;
}

/** The names the model wrote, keyed by issue; entries that do not fit are left out. */
export function parseIssueNames(answer: string, keys: Set<string>): Map<string, IssueName> {
  const out = new Map<string, IssueName>();
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start < 0 || end <= start) return out;
  let raw: unknown;
  try {
    raw = JSON.parse(answer.slice(start, end + 1));
  } catch {
    return out;
  }
  const list = (raw as { issues?: unknown }).issues;
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    const parsed = named.safeParse(item);
    if (!parsed.success || !keys.has(parsed.data.key)) continue;
    const n = parsed.data;
    out.set(n.key, {
      ...n,
      title: cleanSummary(n.title),
      summary: cleanSummary(n.summary),
      actors: n.actors.map(cleanSummary),
      aspects: n.aspects.map((a) => cleanSummary(a).toLowerCase()),
    });
  }
  return out;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dateText = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
  });

// Patrol reports that say all is calm.
const ROUTINE =
  /aman kondusif|terpantau aman|aman nyaman|aman terkendali|non kejadian|monitoring wilayah/;

/** Without AI: urgent or threat categories are a problem, calm patrols routine, the rest activity. */
export function kindOf(f: IssueFacts): IssueKind {
  if (f.urgent > 0) return "gangguan";
  if (f.phrases.some((p) => ROUTINE.test(p))) return "rutin";
  return f.threatCategory ? "gangguan" : "kegiatan";
}

/** A plain name from the numbers, used when AI is off or fails. */
export function templateName(f: IssueFacts): Omit<IssueName, "key"> {
  const place = f.places[0]?.name;
  const topic = f.phrases[0] ? capital(f.phrases[0]) : (f.categories[0]?.name ?? f.field);
  return {
    kind: kindOf(f),
    title: place ? `${topic} di ${place}` : topic,
    summary: `${f.size} laporan ${f.field} sejak ${dateText(f.first)}${
      f.places.length ? ` di ${f.places.map((p) => p.name).join(", ")}` : ""
    }${f.urgent ? `, ${f.urgent} di antaranya mendesak` : ""}.`,
    actors: [],
    aspects: f.categories.map((c) => c.name.toLowerCase()).slice(0, 3),
  };
}
