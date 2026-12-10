// "Lupa kata sandi": volunteers know their member code, staff their email; both work here.
// The answer is the same whether or not an account matches, so nobody can probe for accounts.
import { schema } from "@fkdm/db";
import { turnstileToken, z } from "@fkdm/shared";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { auth } from "./auth.ts";
import { db } from "./db.ts";
import { clientIp, rateLimiter } from "./rate-limit.ts";
import { CAPTCHA_FAILED, passesTurnstile } from "./turnstile.ts";

const body = z.object({ identifier: z.string().trim().min(1).max(200), turnstileToken });
const perIdentifier = rateLimiter(3, 60 * 60_000);
const perIp = rateLimiter(20, 60 * 60_000);

const SENT = {
  ok: true,
  message:
    "Jika akun ditemukan, tautan untuk membuat kata sandi baru telah dikirim ke email yang terdaftar.",
};

const checksPerIp = rateLimiter(60, 60 * 60_000);

/**
 * Whether a reset link can still be used, so the page can say so before anyone types a new
 * password. Better Auth keeps a token as `reset-password:<token>` until it is used or expires.
 */
export const resetPasswordStatus = new Hono().get("/", async (c) => {
  if (checksPerIp(clientIp(c.req.header("x-forwarded-for")))) return c.json({ valid: false }, 429);
  const token = c.req.query("token") ?? "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return c.json({ valid: false });
  const [row] = await db
    .select({ id: schema.verifications.id })
    .from(schema.verifications)
    .where(
      and(
        eq(schema.verifications.identifier, `reset-password:${token}`),
        gt(schema.verifications.expiresAt, new Date()),
      ),
    );
  return c.json({ valid: !!row });
});

export const forgotPassword = new Hono().post("/", async (c) => {
  const parsed = body.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ message: "Isi ID Anggota atau email." }, 400);
  const identifier = parsed.data.identifier.toLowerCase();

  if (perIp(clientIp(c.req.header("x-forwarded-for"))) || perIdentifier(identifier)) {
    return c.json({ message: "Terlalu banyak permintaan. Coba lagi dalam 1 jam." }, 429);
  }

  // Bot check (when Turnstile is set up): no email goes out for a robot.
  if (
    !(await passesTurnstile(parsed.data.turnstileToken, clientIp(c.req.header("x-forwarded-for"))))
  )
    return c.json(CAPTCHA_FAILED, 400);

  const [user] = await db
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(
      and(
        identifier.includes("@")
          ? eq(sql`lower(${schema.users.email})`, identifier)
          : eq(sql`lower(${schema.users.code})`, identifier),
        eq(schema.users.status, "active"),
        isNull(schema.users.deletedAt),
      ),
    );

  // Better Auth stores the one-time token and calls sendResetPassword (auth.ts). Not awaited,
  // so the reply takes as long whether or not an account matched.
  if (user) {
    auth.api
      .requestPasswordReset({ body: { email: user.email } })
      .catch((err) => console.error("password reset request failed", err));
  }
  return c.json(SENT);
});
