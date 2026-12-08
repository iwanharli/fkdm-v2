// Data clean-up rules applied to v1 values before they enter v2. Pure functions: the audit
// (src/audit.ts) reports what they change, the migration (src/index.ts) applies them.

/** Placeholder domain for accounts without email; `.invalid` never resolves, so nothing is sent. */
export const NO_EMAIL_DOMAIN = "tanpa-email.invalid";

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

/**
 * Indonesian mobile numbers as +62…: accepts 08…, 628…, +62 8…, 8…; null when the result is
 * not a plausible mobile number (10 to 13 digits after the leading 0).
 */
export function normalizePhone(v: string | null | undefined): string | null {
  let d = (v ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("62")) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  if (!d.startsWith("8") || d.length < 9 || d.length > 12) return null;
  return `+62${d}`;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;

/** Lower-case, trimmed email, or null when missing or malformed. */
export function normalizeEmail(v: string | null | undefined): string | null {
  const t = v?.trim().toLowerCase();
  return t && EMAIL.test(t) ? t : null;
}

export const placeholderEmail = (code: string) => `${code.toLowerCase()}@${NO_EMAIL_DOMAIN}`;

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

/**
 * Draft mapping of v1 free-text ("custom") categories, by the report's root (IA or LK).
 * First match wins. Targets are v2 category codes; LK-MON is a proposed new category
 * "Monitoring Wilayah". To be approved before the real migration.
 */
export const CUSTOM_CATEGORY_RULES: Record<"IA" | "LK", CategoryRule[]> = {
  LK: [
    {
      target: "LK-MON",
      pattern: /monitor|pemantau|pantau|patroli|kewilayah|keliling|sidak|cek wilayah/,
    },
    {
      target: "LK-KESRA",
      pattern:
        /keseh|posyandu|puskesmas|dbd|jentik|gizi|stunting|agama|keagama|masjid|gereja|majelis|pengajian|sosial|pendidik|sekolah|bansos|lansia|disabil|anak|kesra/,
    },
    {
      target: "LK-EKBANG",
      pattern:
        /lingkung|kebersih|sampah|banjir|genang|saluran|drainase|jalan|infrastruk|pembangun|ekonomi|umkm|pasar|harga|pkl|parkir|lampu|pju|pohon|taman|ekbang/,
    },
    {
      target: "LK-KESBANG",
      pattern:
        /kamtibmas|keaman|ketertib|tawuran|ormas|politik|pemilu|demo|unjuk|konflik|narkob|kriminal|pencuri|kesbang|bencana|kebakar/,
    },
    {
      target: "LK-PEM",
      pattern:
        /pemerint|administr|rapat|koordinasi|piket|apel|kegiatan|musrenbang|\brt\b|\brw\b|kelurah|kecamat|\bpem\b/,
    },
  ],
  IA: [
    { target: "IA-SOS-04", pattern: /keseh|wabah|dbd|penyakit/ },
    { target: "IA-KAM-03", pattern: /lingkung|bencana|banjir|kebakar|sampah/ },
    { target: "IA-SOS-02", pattern: /tawuran|ketertib|kamtibmas|warga|sosial/ },
    { target: "IA-KAM-01", pattern: /kriminal|pencuri|begal|jambret/ },
    { target: "IA-KAM-02", pattern: /narkob|narkotik/ },
    { target: "IA-POL-02", pattern: /demo|unjuk|aksi massa/ },
    { target: "IA-EKO-01", pattern: /pangan|harga|sembako|beras/ },
    { target: "IA-SOS-01", pattern: /agama|keagama|sara|etnis/ },
  ],
};

/** Proposed target for a free-text category, or null when no rule matches (review by hand). */
export function mapCustomCategory(
  root: string,
  text: string,
): { target: string; rule: string } | null {
  const key = categoryKey(text);
  const rules = CUSTOM_CATEGORY_RULES[root.startsWith("IA") ? "IA" : "LK"];
  const hit = rules.find((r) => r.pattern.test(key));
  return hit ? { target: hit.target, rule: hit.pattern.source.split("|")[0] ?? "" } : null;
}
