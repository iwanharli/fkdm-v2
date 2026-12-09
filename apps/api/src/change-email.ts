// Staff and pelapor change their own sign-in email: the request needs the current password, and the new
// address only takes effect once its owner clicks the link mailed to it. Role and region stay
// with the superadmin (management.ts).
import { randomBytes } from "node:crypto";
import { schema } from "@fkdm/db";
import { type emailChangeInput, isPlaceholderEmail, type z } from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { and, eq, gt, isNull, like, ne, sql } from "drizzle-orm";
import { Hono } from "hono";
import { googleEnabled } from "./auth.ts";
import { db } from "./db.ts";
import { audit } from "./management.ts";
import { passwordHasher } from "./password.ts";
import { sendEmail } from "./queue.ts";
import { clientIp, rateLimiter } from "./rate-limit.ts";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";
const EXPIRES_HOURS = 24;
const PREFIX = "change-email:";
const perUser = rateLimiter(5, 60 * 60_000);
const perIp = rateLimiter(30, 60 * 60_000);

type Pending = { userId: string; newEmail: string };

const wib = (d: Date) =>
  `${d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} WIB`;

/**
 * Another account holds this address. Emails are unique across all accounts, deleted ones
 * included (citext unique column), so a deleted account's address stays taken too.
 */
async function emailTaken(email: string, userId: string) {
  const [other] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(sql`lower(${schema.users.email}) = ${email}`, ne(schema.users.id, userId)));
  return !!other;
}

const mine = (userId: string) =>
  and(
    like(schema.verifications.identifier, `${PREFIX}%`),
    sql`(${schema.verifications.value}::jsonb ->> 'userId') = ${userId}`,
  );

export async function pendingEmailChange(userId: string) {
  const [row] = await db
    .select({ value: schema.verifications.value, expiresAt: schema.verifications.expiresAt })
    .from(schema.verifications)
    .where(and(mine(userId), gt(schema.verifications.expiresAt, new Date())));
  if (!row) return null;
  return { newEmail: (JSON.parse(row.value) as Pending).newEmail, expiresAt: row.expiresAt };
}

export async function cancelEmailChange(userId: string) {
  await db.delete(schema.verifications).where(mine(userId));
  return { ok: true as const };
}

export async function requestEmailChange(userId: string, input: z.output<typeof emailChangeInput>) {
  if (perUser(userId))
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message: "Terlalu banyak permintaan. Coba lagi dalam 1 jam.",
    });
  const [user] = await db
    .select({ name: schema.users.name, email: schema.users.email, role: schema.users.role })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  if (!user) throw new ORPCError("NOT_FOUND");
  // With Google sign-in on, a pelapor's email is the one of their linked Google account.
  if (googleEnabled() && user.role === "member")
    throw new ORPCError("BAD_REQUEST", {
      message: "Email mengikuti akun Google yang ditautkan di biodata.",
    });
  const newEmail = input.newEmail;
  if (newEmail === user.email.toLowerCase())
    throw new ORPCError("BAD_REQUEST", { message: "Email baru sama dengan email saat ini." });
  if (isPlaceholderEmail(newEmail))
    throw new ORPCError("BAD_REQUEST", {
      message: "Gunakan alamat email yang bisa menerima pesan.",
    });

  // Accounts with a password prove it again; a session alone may be a borrowed device.
  const [credential] = await db
    .select({ password: schema.accounts.password })
    .from(schema.accounts)
    .where(and(eq(schema.accounts.userId, userId), eq(schema.accounts.providerId, "credential")));
  if (credential?.password) {
    const ok =
      !!input.password &&
      (await passwordHasher.verify({ hash: credential.password, password: input.password }));
    if (!ok) throw new ORPCError("BAD_REQUEST", { message: "Kata sandi salah." });
  }
  if (await emailTaken(newEmail, userId))
    throw new ORPCError("CONFLICT", { message: "Email ini sudah dipakai akun lain." });

  const pending = await mailLink(userId, user.name, newEmail, "change");
  await audit({ id: userId }, "auth.email_change_request", "user", userId, { newEmail });
  return pending;
}

/** Stores a one-time link for `email` (replacing any pending one) and mails it there. */
async function mailLink(userId: string, name: string, email: string, kind: "change" | "verify") {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + EXPIRES_HOURS * 3_600_000);
  await db.transaction(async (tx) => {
    await tx.delete(schema.verifications).where(mine(userId)); // One pending link at a time.
    await tx.insert(schema.verifications).values({
      identifier: `${PREFIX}${token}`,
      value: JSON.stringify({ userId, newEmail: email } satisfies Pending),
      expiresAt,
    });
  });
  await sendEmail({
    template: "email-change-verify",
    to: email,
    data: {
      name,
      newEmail: email,
      url: `${WEB_URL}/verify-email?token=${encodeURIComponent(token)}`,
      expiresInHours: EXPIRES_HOURS,
      kind,
    },
  });
  return { newEmail: email, expiresAt };
}

/**
 * Mails a link that verifies the account's current email (a pelapor's first email is typed in
 * the biodata, unverified). Nothing happens for a placeholder or an already verified address.
 */
export async function sendEmailVerification(userId: string, { limited = true } = {}) {
  if (limited && perUser(userId))
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message: "Terlalu banyak permintaan. Coba lagi dalam 1 jam.",
    });
  const [user] = await db
    .select({
      name: schema.users.name,
      email: schema.users.email,
      emailVerified: schema.users.emailVerified,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  if (!user) throw new ORPCError("NOT_FOUND");
  if (isPlaceholderEmail(user.email) || user.emailVerified)
    throw new ORPCError("BAD_REQUEST", { message: "Tidak ada email yang perlu diverifikasi." });
  return mailLink(userId, user.name, user.email.toLowerCase(), "verify");
}

const body = (v: unknown) =>
  typeof (v as { token?: unknown })?.token === "string" ? (v as { token: string }).token : "";

/**
 * POST /auth/confirm-email {token}: the link's page calls this. Works signed in or not: the
 * token itself proves the new address is reachable, and the request already proved the password.
 */
export const confirmEmail = new Hono().post("/", async (c) => {
  if (perIp(clientIp(c.req.header("x-forwarded-for"))))
    return c.json({ ok: false, reason: "limit" }, 429);
  const token = body(await c.req.json().catch(() => null));
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return c.json({ ok: false, reason: "invalid" });

  const [row] = await db
    .select()
    .from(schema.verifications)
    .where(
      and(
        eq(schema.verifications.identifier, `${PREFIX}${token}`),
        gt(schema.verifications.expiresAt, new Date()),
      ),
    );
  if (!row) return c.json({ ok: false, reason: "invalid" });
  const { userId, newEmail } = JSON.parse(row.value) as Pending;

  const [user] = await db
    .select({ name: schema.users.name, email: schema.users.email })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.id, userId),
        eq(schema.users.status, "active"),
        isNull(schema.users.deletedAt),
      ),
    );
  if (!user) return c.json({ ok: false, reason: "invalid" });
  if (await emailTaken(newEmail, userId)) {
    await db.delete(schema.verifications).where(eq(schema.verifications.id, row.id));
    return c.json({ ok: false, reason: "taken" });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({ email: newEmail, emailVerified: true })
      .where(eq(schema.users.id, userId));
    await tx.delete(schema.verifications).where(eq(schema.verifications.id, row.id));
  });
  // Same address: the link only proved the current email works.
  if (user.email.toLowerCase() === newEmail) {
    await audit({ id: userId }, "auth.email_verify", "user", userId);
    return c.json({ ok: true, email: newEmail, kind: "verify" });
  }
  await audit({ id: userId }, "auth.email_change", "user", userId, {
    from: user.email,
    to: newEmail,
  });
  // The old address learns of it, so a takeover does not go unnoticed.
  if (!isPlaceholderEmail(user.email))
    await sendEmail({
      template: "email-changed",
      to: user.email,
      data: { name: user.name, newEmail, at: wib(new Date()) },
    });
  return c.json({ ok: true, email: newEmail, kind: "change" });
});
