// Pelapor biodata: what must be filled in before a report can be filed, and the rules for each
// field. Shared by the API (enforcement), the web form and the v1 migration.
import { z } from "zod";
import { genders } from "./enums.ts";
import { PROVINCES, REGENCIES } from "./regions-id.ts";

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

/** Province names by the first two digits of a NIK (kode wilayah Kemendagri). */
export const NIK_PROVINCES = PROVINCES;

/** Born outside Indonesia: the one birthplace that is not a kabupaten/kota. */
export const BIRTHPLACE_ABROAD = "Luar Indonesia";

/** Birthplace choices: every kabupaten/kota, with its province to tell similar names apart. */
export const BIRTHPLACES = REGENCIES.map(([code, name]) => ({
  code,
  name,
  province: PROVINCES[code.slice(0, 2)] ?? "",
}));
const birthplaceByKey = new Map<string, string>([
  ...BIRTHPLACES.map((b) => [b.name.toLowerCase(), b.name] as const),
  [BIRTHPLACE_ABROAD.toLowerCase(), BIRTHPLACE_ABROAD],
]);

/** The listed birthplace a typed value refers to ("kota  bandung" -> "Kota Bandung"), or null. */
export function canonicalBirthplace(v: string | null | undefined): string | null {
  const key = v?.replace(/\s+/g, " ").trim().toLowerCase();
  return key ? (birthplaceByKey.get(key) ?? null) : null;
}

/** Kabupaten/kota where a NIK was issued: a likely birthplace to offer first. */
export function birthplaceFromNik(nik: string): string | null {
  const code = nik.replace(/\D/g, "").slice(0, 4);
  return code.length === 4
    ? (BIRTHPLACES.find((b) => b.code === `${code.slice(0, 2)}.${code.slice(2)}`)?.name ?? null)
    : null;
}

/**
 * Birthplaces matching a search ("bandung", "kab bogor", "jawa barat"): every word must appear
 * in the name or province; names starting with the search come first.
 */
export function searchBirthplaces(query: string, limit = 8) {
  const words = query
    .toLowerCase()
    .replace(/\bkab\.?\b/g, "kabupaten")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return [];
  const bare = (n: string) => n.toLowerCase().replace(/^(kota|kabupaten) /, "");
  const first = words.join(" ");
  const rank = (n: string) => (bare(n) === first ? 0 : bare(n).startsWith(first) ? 1 : 2);
  const all = [...BIRTHPLACES, { code: "", name: BIRTHPLACE_ABROAD, province: "" }];
  return (
    all
      .filter((b) => {
        const hay = `${b.name} ${b.province}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      // Exact name first ("bandung": Kota and Kabupaten Bandung), then names starting with it.
      .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
      .slice(0, limit)
  );
}

export type NikInfo = {
  /** YYYY-MM-DD, from digits 7-12 (DDMMYY; women add 40 to the day). */
  birthdate: string;
  gender: "male" | "female";
  /** Where the NIK was issued (not the birthplace): "31", "31.74", "31.74.02". */
  province: string;
  provinceName: string;
  city: string;
  district: string;
};

/**
 * What a NIK says about its owner, or null when it is not a valid NIK: 16 digits, a known
 * province, and a real calendar date. Two-digit years fall in the last 100 years.
 */
export function nikInfo(raw: string): NikInfo | null {
  const nik = raw.replace(/\D/g, "");
  if (nik.length !== 16) return null;
  const provinceName = NIK_PROVINCES[nik.slice(0, 2)];
  if (!provinceName) return null;
  const dd = Number(nik.slice(6, 8));
  const female = dd > 40;
  const day = female ? dd - 40 : dd;
  const month = Number(nik.slice(8, 10));
  const yy = Number(nik.slice(10, 12));
  const now = new Date().getFullYear();
  const year = 2000 + yy <= now ? 2000 + yy : 1900 + yy;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || day < 1) return null;
  return {
    birthdate: date.toISOString().slice(0, 10),
    gender: female ? "female" : "male",
    province: nik.slice(0, 2),
    provinceName,
    city: `${nik.slice(0, 2)}.${nik.slice(2, 4)}`,
    district: `${nik.slice(0, 2)}.${nik.slice(2, 4)}.${nik.slice(4, 6)}`,
  };
}

export const isValidNik = (nik: string) => nikInfo(nik) !== null;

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
    // Empty when the email comes from Google (verified there instead of typed here).
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(200)
      .pipe(z.union([z.literal(""), z.email("Email tidak valid")]))
      .default("")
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
    // One of the listed kabupaten/kota (or abroad), stored with its official name.
    birthplace: z.string().transform((v, ctx) => {
      const name = canonicalBirthplace(v);
      if (!name)
        ctx.addIssue({
          code: "custom",
          message: v.trim() ? "Pilih tempat lahir dari daftar" : "Tempat lahir wajib diisi",
        });
      return name ?? "";
    }),
  })
  // Birth date and sex are not typed: they are read from the NIK, so they always agree with it.
  .transform((v, ctx) => {
    const info = nikInfo(v.nik);
    if (!info) return { ...v, birthdate: "", gender: "male" as const };
    if (info.birthdate > BIRTHDATE_MAX())
      ctx.addIssue({
        code: "custom",
        path: ["nik"],
        message: "Usia minimal 17 tahun (menurut NIK)",
      });
    if (info.birthdate < BIRTHDATE_MIN())
      ctx.addIssue({
        code: "custom",
        path: ["nik"],
        message: "Tanggal lahir pada NIK tidak valid",
      });
    return { ...v, birthdate: info.birthdate, gender: info.gender };
  });
export type BiodataInput = z.input<typeof biodataInput>;

export const biodata = z.object({
  name: z.string(),
  /** Empty when the account only has a placeholder address. */
  email: z.string(),
  /** Confirmed by its owner (through Google). */
  emailVerified: z.boolean(),
  /** "google": the email comes from a linked Google account; "typed": entered in the form. */
  emailSource: z.enum(["google", "typed"]),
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
  /** Required to be true when emails are verified through Google. */
  emailVerified?: boolean;
  phone: string | null;
  nik: string | null;
  birthplace: string | null;
  birthdate: string | null;
  gender: string | null;
  regionCode: string | null;
};

/** Labels of the required fields that are still empty or invalid. Empty list = complete. */
export function missingBiodata(s: Stored, opts: { verifiedEmail?: boolean } = {}): string[] {
  const missing: string[] = [];
  // Same format rules as the form, so data saved before them (e.g. migrated from v1) must be
  // corrected by its owner before the next report: "Member 001" is not a name, a mistyped
  // domain is not an address.
  const name = tidyName(s.name) ?? "";
  if (!NAME_CHARS.test(name) || letters(name) < 3) missing.push(BIODATA_FIELDS.name);
  const domain = s.email?.split("@")[1]?.toLowerCase() ?? "";
  if (
    !s.email ||
    isPlaceholderEmail(s.email) ||
    EMAIL_TYPOS[domain] ||
    (opts.verifiedEmail && !s.emailVerified)
  )
    missing.push(BIODATA_FIELDS.email);
  if (!normalizePhone(s.phone)) missing.push(BIODATA_FIELDS.phone);
  if (!s.nik || !isValidNik(s.nik)) missing.push(BIODATA_FIELDS.nik);
  if (!canonicalBirthplace(s.birthplace)) missing.push(BIODATA_FIELDS.birthplace);
  // Birth date and sex must be the ones in the NIK (data saved before that rule may differ).
  const info = s.nik ? nikInfo(s.nik) : null;
  if (
    !s.birthdate ||
    s.birthdate > BIRTHDATE_MAX() ||
    s.birthdate < BIRTHDATE_MIN() ||
    (info && info.birthdate !== s.birthdate)
  )
    missing.push(BIODATA_FIELDS.birthdate);
  if (!s.gender || (info && info.gender !== s.gender)) missing.push(BIODATA_FIELDS.gender);
  if (!s.regionCode) missing.push(BIODATA_FIELDS.region);
  return missing;
}
