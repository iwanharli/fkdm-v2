// Pengaturan sistem › Turnstile and › Sentry (superadmin): read, save, check.
import {
  encryptSecret,
  loadSentrySettings,
  loadTurnstileSettings,
  type StoredSentry,
  type StoredTurnstile,
  saveSentrySettings,
  saveTurnstileSettings,
  sentryOf,
  turnstileOf,
} from "@fkdm/db";
import {
  SENTRY_SETTING,
  type SentrySettingsView,
  type sentrySettingsInput,
  TURNSTILE_SETTING,
  type TurnstileSettingsView,
  type turnstileSettingsInput,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { db } from "./db.ts";
import { type Actor, audit } from "./management.ts";
import { applySentry, sentryTestEvent } from "./sentry.ts";
import { forgetTurnstile, siteverify, turnstileConfig } from "./turnstile.ts";

const turnstileView = (s: StoredTurnstile): TurnstileSettingsView => ({
  enabled: s.enabled,
  siteKey: s.siteKey,
  hasSecret: !!s.secretEnc,
  source: turnstileOf(s)?.source ?? "none",
});

export const getTurnstile = async () => turnstileView(await loadTurnstileSettings(db));

export async function saveTurnstile(input: z.output<typeof turnstileSettingsInput>, actor: Actor) {
  const prev = await loadTurnstileSettings(db);
  const next: StoredTurnstile = { ...prev, enabled: input.enabled, siteKey: input.siteKey };
  if (input.secretKey !== undefined)
    next.secretEnc = input.secretKey ? encryptSecret(input.secretKey) : null;
  if (next.enabled && !(next.siteKey && next.secretEnc))
    throw new ORPCError("BAD_REQUEST", {
      message: "Isi site key dan secret key sebelum mengaktifkan.",
    });
  await saveTurnstileSettings(db, next);
  forgetTurnstile();
  await audit(actor, "settings.turnstile", "setting", TURNSTILE_SETTING, {
    enabled: next.enabled,
    siteKey: next.siteKey,
    secretChanged: input.secretKey !== undefined,
  });
  return turnstileView(next);
}

/**
 * Checks the secret with Cloudflare using a made-up token: a valid secret gets
 * "invalid-input-response" (the token is wrong), a wrong one "invalid-input-secret".
 */
export async function testTurnstile() {
  const config = await turnstileConfig();
  if (!config) return { ok: false, message: "Turnstile belum diatur. Isi lalu simpan dulu." };
  try {
    const codes = (await siteverify(config.secret, "uji-koneksi-fkdm"))["error-codes"] ?? [];
    if (codes.includes("invalid-input-secret"))
      return {
        ok: false,
        message: "Cloudflare menolak secret key. Salin ulang dari dasbor Turnstile.",
      };
    return {
      ok: true,
      message: "Secret key diterima Cloudflare. Coba juga halaman login di jendela samaran.",
    };
  } catch (e) {
    return { ok: false, message: `Tidak bisa menghubungi Cloudflare: ${(e as Error).message}` };
  }
}

const sentryView = (s: StoredSentry): SentrySettingsView => ({
  enabled: s.enabled,
  dsn: s.dsn,
  environment: s.environment,
  source: sentryOf(s)?.source ?? "none",
});

export const getSentry = async () => sentryView(await loadSentrySettings(db));

export async function saveSentry(input: z.output<typeof sentrySettingsInput>, actor: Actor) {
  if (input.enabled && !input.dsn)
    throw new ORPCError("BAD_REQUEST", { message: "Isi DSN sebelum mengaktifkan." });
  const next: StoredSentry = {
    enabled: input.enabled,
    dsn: input.dsn,
    environment: input.environment || "production",
  };
  await saveSentrySettings(db, next);
  await applySentry();
  await audit(actor, "settings.sentry", "setting", SENTRY_SETTING, {
    enabled: next.enabled,
    environment: next.environment,
  });
  return sentryView(next);
}

/** Sends a test event from the API to the project in use. */
export async function testSentry() {
  const config = await applySentry();
  if (!config) return { ok: false, message: "Sentry belum diatur. Isi lalu simpan dulu." };
  const id = await sentryTestEvent();
  return id
    ? {
        ok: true,
        message: `Event uji terkirim (ID ${id.slice(0, 8)}…). Cek di proyek Sentry Anda.`,
      }
    : { ok: false, message: "Event uji tidak terkirim." };
}

/** What the browser needs (public): the Turnstile site key and the Sentry DSN. */
export async function publicSecurityConfig() {
  const [turnstile, sentry] = await Promise.all([
    turnstileConfig(),
    loadSentrySettings(db).then(sentryOf),
  ]);
  return {
    turnstileSiteKey: turnstile?.siteKey ?? null,
    sentry: sentry ? { dsn: sentry.dsn, environment: sentry.environment } : null,
  };
}
