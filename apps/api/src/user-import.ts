// Bulk user import from the Excel template. Every row is checked and reported on its own;
// only rows without errors are saved, all in one transaction.
import { schema } from "@fkdm/db";
import {
  type ImportUsersResult,
  importedUser,
  type importUsersInput,
  randomPassword,
  type UserRole,
  type z,
} from "@fkdm/shared";
import { inArray, type SQL, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { passwordHasher } from "./password.ts";
import { rows } from "./sql.ts";

const ROLES: Record<string, UserRole> = {
  pelapor: "member",
  relawan: "member", // v1 / older templates
  member: "member",
  admin: "admin",
  superadmin: "superadmin",
  pemantau: "viewer",
  viewer: "viewer",
};

const REGION_CODE = /^\s*(\d{2}(?:\.\d{2}){0,2}(?:\.\d{4})?)(?!\d)/;

/** Spreadsheet apps drop the leading 0 of phone numbers typed as numbers. */
const normalizePhone = (phone: string) => {
  const p = phone.trim();
  return /^8\d{7,}$/.test(p) ? `0${p}` : p;
};

export async function importUsers(input: z.output<typeof importUsersInput>, actor: { id: string }) {
  const parsed = input.rows.map((raw) => {
    const errors: string[] = [];
    const roleText = raw.role.trim().toLowerCase();
    const role = roleText ? ROLES[roleText] : "member";
    if (!role) errors.push(`Peran "${raw.role}" tidak dikenal`);
    const regionText = raw.region.trim();
    const regionCode = regionText ? (REGION_CODE.exec(regionText)?.[1] ?? null) : "";
    if (regionCode === null) errors.push("Wilayah harus diawali kode wilayah dari sheet Wilayah");
    const email = raw.email.trim().toLowerCase();
    const phone = normalizePhone(raw.phone);
    const result = importedUser.safeParse({
      name: raw.name,
      email,
      phone,
      role: role ?? "member",
      regionCode: regionCode ?? "",
      password: raw.password.trim(),
    });
    if (!result.success) errors.push(...result.error.issues.map((issue) => issue.message));
    return {
      row: raw.row,
      errors,
      email,
      phone,
      regionCode,
      user: result.success ? result.data : null,
    };
  });

  // Duplicates inside the file.
  const seen = new Map<string, number>();
  for (const p of parsed) {
    for (const [key, label] of [
      [p.email && `email:${p.email}`, "Email"],
      [p.phone && `phone:${p.phone}`, "Nomor HP"],
    ] as const) {
      if (!key) continue;
      const first = seen.get(key);
      if (first) p.errors.push(`${label} sama dengan baris ${first}`);
      else seen.set(key, p.row);
    }
  }

  // Conflicts with existing accounts (deleted ones too: the unique index covers them) and unknown regions.
  // Checked on every row, so a row with several problems shows them all at once.
  const emails = [...new Set(parsed.map((p) => p.email).filter(Boolean))];
  const phones = [...new Set(parsed.map((p) => p.phone).filter(Boolean))];
  const codes = [...new Set(parsed.map((p) => p.regionCode).filter((v): v is string => !!v))];
  const lookup = (list: string[], query: SQL) => (list.length ? rows<{ v: string }>(query) : []);
  const [takenEmails, takenPhones, knownRegions] = await Promise.all([
    lookup(
      emails,
      sql`select lower(email) as v from ${schema.users} where ${inArray(sql`lower(email)`, emails)}`,
    ),
    lookup(
      phones,
      sql`select phone as v from ${schema.users} where ${inArray(schema.users.phone, phones)}`,
    ),
    lookup(
      codes,
      sql`select code as v from ${schema.regions} where ${inArray(schema.regions.code, codes)}`,
    ),
  ]);
  const emailSet = new Set(takenEmails.map((r) => r.v));
  const phoneSet = new Set(takenPhones.map((r) => r.v));
  const regionSet = new Set(knownRegions.map((r) => r.v));
  for (const p of parsed) {
    if (emailSet.has(p.email)) p.errors.push("Email sudah dipakai akun lain");
    if (p.phone && phoneSet.has(p.phone)) p.errors.push("Nomor HP sudah dipakai akun lain");
    if (p.regionCode && !regionSet.has(p.regionCode))
      p.errors.push(`Kode wilayah ${p.regionCode} tidak ditemukan`);
  }

  const result: ImportUsersResult = {
    rows: parsed.map((p) => ({ row: p.row, errors: p.errors })),
    created: 0,
  };
  const ready = parsed.filter((p) => p.user && p.errors.length === 0);
  if (input.dryRun || ready.length === 0) return result;

  const prepared = await Promise.all(
    ready.map(async (p) => {
      const u = p.user as NonNullable<typeof p.user>;
      const password = u.password || randomPassword();
      return { p, u, password, generated: !u.password, hash: await passwordHasher.hash(password) };
    }),
  );

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(schema.users)
      .values(
        prepared.map(({ u }) => ({
          name: u.name,
          email: u.email.toLowerCase(),
          phone: u.phone || null,
          role: u.role,
          regionCode: u.regionCode || null,
          emailVerified: true,
        })),
      )
      .returning({ id: schema.users.id, code: schema.users.code, email: schema.users.email });
    const byEmail = new Map(inserted.map((u) => [u.email.toLowerCase(), u]));
    await tx.insert(schema.accounts).values(
      prepared.map(({ u, hash }) => {
        const id = byEmail.get(u.email.toLowerCase())?.id as string;
        return { userId: id, accountId: id, providerId: "credential", password: hash };
      }),
    );
    await tx.insert(schema.auditLogs).values(
      inserted.map((u) => ({
        actorId: actor.id,
        action: "user.import",
        entityType: "user",
        entityId: u.id,
        meta: null,
      })),
    );
    for (const { p, u, password, generated } of prepared) {
      const out = result.rows[parsed.indexOf(p)];
      if (!out) continue;
      out.code = byEmail.get(u.email.toLowerCase())?.code;
      if (generated) out.password = password;
    }
  });
  result.created = prepared.length;
  return result;
}

/** Every DKI Jakarta city, district and village, labelled "code · name, parents". */
export async function regionOptions() {
  const list = await rows<{ code: string; name: string; d: string | null; c: string | null }>(sql`
    select r.code, r.name, d.name as d, c.name as c
    from ${schema.regions} r
    left join ${schema.regions} d on d.code = r.parent_code and d.level > 1
    left join ${schema.regions} c on c.code = d.parent_code and c.level > 1
    where r.code like '31.%'
    order by r.code
  `);
  const short = (n: string | null) =>
    n?.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ");
  return list.map((r) => ({
    code: r.code,
    label: `${r.code} · ${[r.name, short(r.d), short(r.c)].filter(Boolean).join(", ")}`,
  }));
}
