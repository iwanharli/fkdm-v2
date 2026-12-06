// One sign-in for volunteers and admins. Volunteers type their member code (as in v1),
// admins usually their email; the account's email never reaches the browser.
import { schema } from "@fkdm/db";
import { z } from "@fkdm/shared";
import { eq, sql } from "drizzle-orm";
import { Hono } from "hono";

import { auth } from "./auth.ts";
import { db } from "./db.ts";

const body = z.object({
  identifier: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
  rememberMe: z.boolean().optional(),
});

// shortcut: in-memory limiter, per API process; move to Redis when the API runs on several instances.
const WINDOW_MS = 10 * 60_000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

function tooManyAttempts(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

const invalid = { code: "INVALID_CREDENTIALS", message: "ID Anggota/email atau kata sandi salah" };

export const signIn = new Hono().post("/", async (c) => {
  const parsed = body.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(invalid, 400);
  const { identifier, password, rememberMe } = parsed.data;

  const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (tooManyAttempts(`${ip}:${identifier.toLowerCase()}`)) {
    return c.json(
      { code: "TOO_MANY_ATTEMPTS", message: "Terlalu banyak percobaan. Coba lagi dalam 10 menit." },
      429,
    );
  }

  const [user] = await db
    .select({ email: schema.users.email })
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
  if (response.ok) return response;

  const error = (await response.json().catch(() => ({}))) as { code?: string };
  if (error.code === "FAILED_TO_CREATE_SESSION") {
    return c.json(
      { code: "ACCOUNT_INACTIVE", message: "Akun tidak aktif. Hubungi koordinator wilayah Anda." },
      403,
    );
  }
  return c.json(invalid, 401);
});
