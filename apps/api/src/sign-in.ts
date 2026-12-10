// One sign-in for volunteers and admins. Volunteers type their member code (as in v1),
// admins usually their email; the account's email never reaches the browser.
import { schema } from "@fkdm/db";
import { turnstileToken, z } from "@fkdm/shared";
import { eq, sql } from "drizzle-orm";
import { Hono } from "hono";

import { auth } from "./auth.ts";
import { db } from "./db.ts";
import { clientIp, rateLimiter } from "./rate-limit.ts";
import { CAPTCHA_FAILED, passesTurnstile } from "./turnstile.ts";

const body = z.object({
  identifier: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
  rememberMe: z.boolean().optional(),
  turnstileToken,
});

const tooManyAttempts = rateLimiter(10, 10 * 60_000);

const invalid = { code: "INVALID_CREDENTIALS", message: "ID Anggota/email atau kata sandi salah" };

export const signIn = new Hono().post("/", async (c) => {
  const parsed = body.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(invalid, 400);
  const { identifier, password, rememberMe } = parsed.data;

  const ip = clientIp(c.req.header("x-forwarded-for"));
  if (tooManyAttempts(`${ip}:${identifier.toLowerCase()}`)) {
    return c.json(
      { code: "TOO_MANY_ATTEMPTS", message: "Terlalu banyak percobaan. Coba lagi dalam 10 menit." },
      429,
    );
  }

  // Bot check (when Turnstile is set up), before anything about the account is looked up.
  if (!(await passesTurnstile(parsed.data.turnstileToken, ip))) return c.json(CAPTCHA_FAILED, 400);

  const [user] = await db
    .select({ id: schema.users.id, email: schema.users.email })
    .from(schema.users)
    .where(
      identifier.includes("@")
        ? eq(schema.users.email, identifier)
        : eq(sql`lower(${schema.users.code})`, identifier.toLowerCase()),
    );
  if (!user) return c.json(invalid, 401);

  // Better Auth checks the password, account status (session hook) and sets the session cookie.
  const response = await auth.api.signInEmail({
    body: { email: user.email, password, rememberMe: rememberMe ?? true },
    headers: c.req.raw.headers,
    asResponse: true,
  });
  if (response.ok) {
    // Login history for the profile's security tab (IP and device, never the password).
    await db
      .insert(schema.auditLogs)
      .values({
        actorId: user.id,
        action: "auth.sign_in",
        entityType: "user",
        entityId: user.id,
        ip,
        userAgent: c.req.header("user-agent")?.slice(0, 300) ?? null,
      })
      .catch(() => {});
    return response;
  }

  const error = (await response.json().catch(() => ({}))) as { code?: string };
  if (error.code === "FAILED_TO_CREATE_SESSION") {
    return c.json(
      { code: "ACCOUNT_INACTIVE", message: "Akun tidak aktif. Hubungi petugas FKDM wilayah Anda." },
      403,
    );
  }
  return c.json(invalid, 401);
});
