// Pelapor biodata: read, save, and the completeness check that gates filing reports.
import { schema } from "@fkdm/db";
import {
  type biodata,
  type biodataInput,
  isPlaceholderEmail,
  missingBiodata,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { and, eq, ne, sql } from "drizzle-orm";
import { googleEnabled } from "./auth.ts";
import { sendEmailVerification } from "./change-email.ts";
import { db } from "./db.ts";
import { audit, rethrowConflict } from "./management.ts";
import { afterAccountChange } from "./matrix/chat.ts";
import { rows } from "./sql.ts";

type Row = {
  name: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  regionCode: string | null;
  regionName: string | null;
  nik: string | null;
  birthplace: string | null;
  birthdate: string | null;
  gender: "male" | "female" | null;
};

async function load(userId: string): Promise<Row> {
  const [r] = await rows<Row>(sql`
    select u.name, u.email, u.email_verified as "emailVerified", u.phone, u.region_code as "regionCode",
      (select string_agg(r.name, ' › ' order by length(r.code)) from ${schema.regions} r
        where u.region_code is not null and (length(r.code) > 2 or u.region_code = r.code) and u.region_code like r.code || '%') as "regionName",
      p.nik, p.birthplace, p.birthdate::text as birthdate, p.gender
    from ${schema.users} u left join ${schema.memberProfiles} p on p.user_id = u.id
    where u.id = ${userId}`);
  if (!r) throw new ORPCError("NOT_FOUND");
  return r;
}

/** Labels of required biodata still missing for a pelapor; staff never need it. */
export async function biodataMissing(userId: string, role: string): Promise<string[]> {
  if (role !== "member") return [];
  return missingBiodata(await load(userId), { verifiedEmail: googleEnabled() });
}

export async function getBiodata(userId: string): Promise<z.output<typeof biodata>> {
  const r = await load(userId);
  return {
    name: r.name,
    email: isPlaceholderEmail(r.email) ? "" : r.email,
    emailVerified: r.emailVerified && !isPlaceholderEmail(r.email),
    emailSource: googleEnabled() ? ("google" as const) : ("typed" as const),
    phone: r.phone ?? "",
    nik: r.nik ?? "",
    birthplace: r.birthplace ?? "",
    birthdate: r.birthdate ?? "",
    gender: r.gender,
    regionName: r.regionName,
    missing: missingBiodata(r, { verifiedEmail: googleEnabled() }),
  };
}

export async function saveBiodata(userId: string, input: z.output<typeof biodataInput>) {
  // With Google, the email is set by linking a Google account (auth.ts), never typed here.
  if (!googleEnabled() && !input.email)
    throw new ORPCError("BAD_REQUEST", { message: "Email wajib diisi" });
  // NIK identifies one person: refuse it when another account already uses it.
  const [taken] = await db
    .select({ id: schema.memberProfiles.userId })
    .from(schema.memberProfiles)
    .where(and(eq(schema.memberProfiles.nik, input.nik), ne(schema.memberProfiles.userId, userId)))
    .limit(1);
  if (taken)
    throw new ORPCError("CONFLICT", {
      message: "NIK sudah terdaftar pada akun lain. Hubungi admin bila ini akun Anda.",
    });

  const [current] = await db
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  // The first real email is typed here; replacing one needs the confirm link (change-email.ts),
  // so a borrowed session cannot move the account to another address.
  const differs = !!input.email && current?.email.toLowerCase() !== input.email;
  if (!googleEnabled() && differs && current && !isPlaceholderEmail(current.email))
    throw new ORPCError("BAD_REQUEST", {
      message: "Email diganti lewat kartu Alamat email dengan tautan konfirmasi.",
    });
  const emailChanged = !googleEnabled() && differs;
  const profile = {
    nik: input.nik,
    birthplace: input.birthplace,
    birthdate: input.birthdate,
    gender: input.gender,
  };
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(schema.users)
        .set({
          name: input.name,
          phone: input.phone,
          ...(emailChanged ? { email: input.email, emailVerified: false } : {}),
        })
        .where(eq(schema.users.id, userId));
      await tx
        .insert(schema.memberProfiles)
        .values({ userId, ...profile })
        .onConflictDoUpdate({ target: schema.memberProfiles.userId, set: profile });
    });
  } catch (e) {
    rethrowConflict(e);
  }
  // NIK and birth data are personal data: the audit log records which fields changed, not values.
  await audit({ id: userId }, "profile.biodata", "user", userId, {
    fields: [
      "name",
      "phone",
      "nik",
      "birthplace",
      "birthdate",
      "gender",
      ...(emailChanged ? ["email"] : []),
    ],
  });
  afterAccountChange(userId);
  // A typed first email gets a verify link right away; reports are not held up by it.
  if (emailChanged)
    sendEmailVerification(userId, { limited: false }).catch((err) =>
      console.error("email verification failed", err),
    );
  return { ok: true as const };
}
