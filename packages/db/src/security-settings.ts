// Turnstile (read by the API) and Sentry (read by the API and the worker) in the `settings`
// table. The Turnstile secret is encrypted like the other keys (ai-settings.ts).
import { SENTRY_SETTING, TURNSTILE_SETTING } from "@fkdm/shared";
import { eq } from "drizzle-orm";
import { decryptSecret } from "./ai-settings.ts";
import type { Db } from "./index.ts";
import * as schema from "./schema/index.ts";

export type StoredTurnstile = { enabled: boolean; siteKey: string; secretEnc: string | null };
export type StoredSentry = { enabled: boolean; dsn: string; environment: string };

const TURNSTILE: StoredTurnstile = { enabled: false, siteKey: "", secretEnc: null };
const SENTRY: StoredSentry = { enabled: false, dsn: "", environment: "production" };

async function load<T>(db: Db, key: string, defaults: T): Promise<T> {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, key));
  return { ...defaults, ...(row?.value as Partial<T> | undefined) };
}

async function save(db: Db, key: string, value: object) {
  await db
    .insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

export const loadTurnstileSettings = (db: Db) => load(db, TURNSTILE_SETTING, TURNSTILE);
export const saveTurnstileSettings = (db: Db, v: StoredTurnstile) => save(db, TURNSTILE_SETTING, v);
export const loadSentrySettings = (db: Db) => load(db, SENTRY_SETTING, SENTRY);
export const saveSentrySettings = (db: Db, v: StoredSentry) => save(db, SENTRY_SETTING, v);

/** The Turnstile keys in use: settings when on and complete, else the environment, else none. */
export function turnstileOf(s: StoredTurnstile) {
  const secret = s.secretEnc ? decryptSecret(s.secretEnc) : null;
  if (s.enabled && s.siteKey && secret)
    return { siteKey: s.siteKey, secret, source: "settings" as const };
  const { NEXT_PUBLIC_TURNSTILE_SITE_KEY: siteKey, TURNSTILE_SECRET_KEY: envSecret } = process.env;
  if (siteKey && envSecret) return { siteKey, secret: envSecret, source: "env" as const };
  return null;
}

/** The Sentry project in use: settings when on, else SENTRY_DSN, else none (no reports). */
export function sentryOf(s: StoredSentry) {
  if (s.enabled && s.dsn)
    return { dsn: s.dsn, environment: s.environment, source: "settings" as const };
  const dsn = process.env.SENTRY_DSN;
  if (dsn)
    return {
      dsn,
      environment: process.env.SENTRY_ENVIRONMENT || "production",
      source: "env" as const,
    };
  return null;
}
