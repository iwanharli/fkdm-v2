// Pelapor biodata: what must be filled in before a report can be filed, and the rules for each
// field. Shared by the API (enforcement), the web form and the v1 migration.
import { z } from "zod";
import { genders } from "./enums.ts";

/**
 * Accounts without an email get `<code>@tanpa-email.invalid`: the auth library needs a unique
 * email, `.invalid` never receives mail. Everywhere else such an address counts as "no email".
 */
export const NO_EMAIL_DOMAIN = "tanpa-email.invalid";
export const placeholderEmail = (code: string) => `${code.toLowerCase()}@${NO_EMAIL_DOMAIN}`;
export const isPlaceholderEmail = (email: string | null | undefined) =>
  !!email && email.toLowerCase().endsWith(`@${NO_EMAIL_DOMAIN}`);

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

/** NIK: 16 digits, a real province code (11–94) and a plausible birth date in digits 7–12. */
export function isValidNik(nik: string): boolean {
  if (!/^\d{16}$/.test(nik)) return false;
  const province = Number(nik.slice(0, 2));
  const day = Number(nik.slice(6, 8)) % 40; // women add 40 to the day
  const month = Number(nik.slice(8, 10));
  return province >= 11 && province <= 94 && day >= 1 && day <= 31 && month >= 1 && month <= 12;
}

/**
 * Person and place names: single spaces, and words typed in all capitals or all lower case
 * become "Title Case" ("BUDI  SANTOSO" -> "Budi Santoso"); mixed case is kept as typed
 * ("McDonald", "DKI Jakarta"). Null when nothing is left.
 */
export function tidyName(v: string | null | undefined): string | null {
  const t = v
    ?.replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!t || t === "-") return null;
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  const cap = (w: string) => (w ? w[0]?.toUpperCase() + w.slice(1).toLowerCase() : w);
  return t
    .split(" ")
    .map((w) =>
      w
        .split(/([-'.’])/)
        .map(cap)
        .join(""),
    )
    .join(" ");
}

// Letters (with accents), spaces and the punctuation names use: titles ("A.Md."), O'Neil, Nur-Aini.
const NAME_CHARS = /^[\p{L}][\p{L} .,'’-]*$/u;
const letters = (v: string) => (v.match(/\p{L}/gu) ?? []).length;

/** Common misspellings of webmail domains, with the intended one. */
const EMAIL_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gemail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.co.i": "yahoo.co.id",
  "hotmial.com": "hotmail.com",
};

/** Birth date and sex written in a NIK (digits 7-12, DDMMYY; women add 40 to the day). */
export function nikBirth(nik: string): { day: number; month: number; yy: number; female: boolean } {
  const day = Number(nik.slice(6, 8));
  return {
    day: day % 40 || 40,
    month: Number(nik.slice(8, 10)),
    yy: Number(nik.slice(10, 12)),
    female: day > 40,
  };
}

const today = () => new Date().toISOString().slice(0, 10);
const yearsAgo = (n: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
};
/** Birth date limits for the form's date picker and the checks below. */
export const BIRTHDATE_MAX = () => yearsAgo(17);
export const BIRTHDATE_MIN = () => yearsAgo(100);

export const biodataInput = z
  .object({
    name: z
      .string()
      .transform((v) => tidyName(v) ?? "")
      .pipe(
        z
          .string()
          .min(3, "Nama lengkap wajib diisi")
          .max(120, "Nama maksimal 120 karakter")
          .regex(
            NAME_CHARS,
            "Nama hanya boleh berisi huruf, spasi, titik, koma, apostrof, dan tanda hubung",
          )
          .refine((v) => letters(v) >= 3, "Nama lengkap wajib diisi"),
      ),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(200)
      .pipe(z.email("Email tidak valid"))
      .superRefine((v, ctx) => {
        const domain = v.split("@")[1] ?? "";
        const fix = EMAIL_TYPOS[domain];
        if (fix) ctx.addIssue({ code: "custom", message: `Periksa email: maksud Anda @${fix}?` });
        if (domain === NO_EMAIL_DOMAIN)
          ctx.addIssue({ code: "custom", message: "Gunakan alamat email yang aktif" });
      }),
    phone: z.string().transform((v, ctx) => {
      const p = normalizePhone(v);
      if (!p)
        ctx.addIssue({ code: "custom", message: "Nomor HP tidak valid, contoh: 0812 3456 7890" });
      return p ?? "";
    }),
    nik: z
      .string()
      .transform((v) => v.replace(/\D/g, ""))
      .refine((v) => v.length === 16, "NIK harus 16 digit")
      .refine(isValidNik, "NIK tidak valid, periksa kembali sesuai KTP"),
    birthplace: z
      .string()
      .transform((v) => tidyName(v) ?? "")
      .pipe(
        z
          .string()
          .min(3, "Tempat lahir wajib diisi")
          .max(100, "Tempat lahir maksimal 100 karakter")
          .regex(NAME_CHARS, "Tempat lahir hanya boleh berisi huruf"),
      ),
    birthdate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib diisi")
      .refine((d) => d <= today() && d >= BIRTHDATE_MIN(), "Tanggal lahir tidak valid")
      .refine((d) => d <= BIRTHDATE_MAX(), "Usia minimal 17 tahun"),
    gender: z.enum(genders, "Pilih jenis kelamin"),
  })
  // The NIK carries the birth date and sex: they must agree with what is typed.
  .superRefine((v, ctx) => {
    // Only once each field is valid on its own, so the more specific message is shown first.
    const dateOk =
      /^\d{4}-\d{2}-\d{2}$/.test(v.birthdate) &&
      v.birthdate >= BIRTHDATE_MIN() &&
      v.birthdate <= BIRTHDATE_MAX();
    if (v.nik.length !== 16 || !isValidNik(v.nik) || !dateOk) return;
    const n = nikBirth(v.nik);
    const [y, m, d] = v.birthdate.split("-").map(Number);
    if (n.day !== d || n.month !== m || n.yy !== (y ?? 0) % 100)
      ctx.addIssue({
        code: "custom",
        path: ["birthdate"],
        message: "Tanggal lahir tidak sesuai dengan NIK",
      });
    if (v.gender && n.female !== (v.gender === "female"))
      ctx.addIssue({
        code: "custom",
        path: ["gender"],
        message: "Jenis kelamin tidak sesuai dengan NIK",
      });
  });
export type BiodataInput = z.input<typeof biodataInput>;

export const biodata = z.object({
  name: z.string(),
  /** Empty when the account only has a placeholder address. */
  email: z.string(),
  phone: z.string(),
  nik: z.string(),
  birthplace: z.string(),
  birthdate: z.string(),
  gender: z.enum(genders).nullable(),
  regionName: z.string().nullable(),
  missing: z.array(z.string()),
});

/** Field labels, in form order. */
export const BIODATA_FIELDS = {
  name: "Nama lengkap",
  email: "Email",
  phone: "Nomor HP",
  nik: "NIK",
  birthplace: "Tempat lahir",
  birthdate: "Tanggal lahir",
  gender: "Jenis kelamin",
  region: "Wilayah (diatur admin)",
} as const;

type Stored = {
  name: string | null;
  email: string | null;
  phone: string | null;
  nik: string | null;
  birthplace: string | null;
  birthdate: string | null;
  gender: string | null;
  regionCode: string | null;
};

/** Labels of the required fields that are still empty or invalid. Empty list = complete. */
export function missingBiodata(s: Stored): string[] {
  const missing: string[] = [];
  // Same format rules as the form, so data saved before them (e.g. migrated from v1) must be
  // corrected by its owner before the next report: "Member 001" is not a name, a mistyped
  // domain is not an address.
  const name = tidyName(s.name) ?? "";
  if (!NAME_CHARS.test(name) || letters(name) < 3) missing.push(BIODATA_FIELDS.name);
  const domain = s.email?.split("@")[1]?.toLowerCase() ?? "";
  if (!s.email || isPlaceholderEmail(s.email) || EMAIL_TYPOS[domain])
    missing.push(BIODATA_FIELDS.email);
  if (!normalizePhone(s.phone)) missing.push(BIODATA_FIELDS.phone);
  if (!s.nik || !isValidNik(s.nik)) missing.push(BIODATA_FIELDS.nik);
  if (!NAME_CHARS.test(tidyName(s.birthplace) ?? "")) missing.push(BIODATA_FIELDS.birthplace);
  if (!s.birthdate || s.birthdate > BIRTHDATE_MAX() || s.birthdate < BIRTHDATE_MIN())
    missing.push(BIODATA_FIELDS.birthdate);
  if (!s.gender) missing.push(BIODATA_FIELDS.gender);
  if (!s.regionCode) missing.push(BIODATA_FIELDS.region);
  return missing;
}
