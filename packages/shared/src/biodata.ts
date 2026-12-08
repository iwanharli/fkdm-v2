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

const today = () => new Date().toISOString().slice(0, 10);
const yearsAgo = (n: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
};

export const biodataInput = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Email tidak valid")),
  phone: z.string().transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p)
      ctx.addIssue({ code: "custom", message: "Nomor HP tidak valid, contoh: 0812 3456 7890" });
    return p ?? "";
  }),
  nik: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine(isValidNik, "NIK harus 16 digit sesuai KTP"),
  birthplace: z.string().trim().min(2, "Tempat lahir wajib diisi").max(100),
  birthdate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib diisi")
    .refine((d) => d <= yearsAgo(17), "Usia minimal 17 tahun")
    .refine((d) => d >= yearsAgo(100) && d <= today(), "Tanggal lahir tidak valid"),
  gender: z.enum(genders, "Pilih jenis kelamin"),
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
  if (!s.name || s.name.trim().length < 2) missing.push(BIODATA_FIELDS.name);
  if (!s.email || isPlaceholderEmail(s.email)) missing.push(BIODATA_FIELDS.email);
  if (!normalizePhone(s.phone)) missing.push(BIODATA_FIELDS.phone);
  if (!s.nik || !isValidNik(s.nik)) missing.push(BIODATA_FIELDS.nik);
  if (!s.birthplace?.trim()) missing.push(BIODATA_FIELDS.birthplace);
  if (!s.birthdate) missing.push(BIODATA_FIELDS.birthdate);
  if (!s.gender) missing.push(BIODATA_FIELDS.gender);
  if (!s.regionCode) missing.push(BIODATA_FIELDS.region);
  return missing;
}
