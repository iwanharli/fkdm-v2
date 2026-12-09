// Pengaturan sistem › Login Google (superadmin): the Google OAuth client, saved and checked.
import { encryptSecret, schema } from "@fkdm/db";
import {
  GOOGLE_SETTING,
  type GoogleSettingsView,
  type googleSettingsInput,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { db } from "./db.ts";
import {
  GOOGLE_DEFAULTS,
  googleFrom,
  loadGoogleSettings,
  refreshGoogle,
  type StoredGoogle,
} from "./google-auth.ts";
import { type Actor, audit } from "./management.ts";
import { rateLimiter } from "./rate-limit.ts";

const testLimit = rateLimiter(20, 60 * 60_000);
const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const WEB_URL = (process.env.WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");

const view = (s: StoredGoogle): GoogleSettingsView => ({
  enabled: s.enabled,
  clientId: s.clientId,
  hasSecret: !!s.clientSecretEnc,
  source: googleFrom(s).source,
  origin: WEB_URL,
  redirectUri: `${API_URL}/api/auth/callback/google`,
});

export const getGoogleSettings = async () => view(await loadGoogleSettings());

export async function saveGoogle(input: z.output<typeof googleSettingsInput>, actor: Actor) {
  const prev = await loadGoogleSettings();
  const next: StoredGoogle = { ...prev, enabled: input.enabled, clientId: input.clientId };
  if (input.clientSecret !== undefined)
    next.clientSecretEnc = input.clientSecret ? encryptSecret(input.clientSecret) : null;
  if (next.enabled && !(next.clientId && next.clientSecretEnc))
    throw new ORPCError("BAD_REQUEST", {
      message: "Isi Client ID dan Client Secret sebelum mengaktifkan.",
    });
  await db
    .insert(schema.settings)
    .values({ key: GOOGLE_SETTING, value: next })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: next } });
  await refreshGoogle();
  await audit(actor, "settings.google", "setting", GOOGLE_SETTING, {
    enabled: next.enabled,
    clientId: next.clientId,
    secretChanged: input.clientSecret !== undefined,
  });
  return view(next);
}

/**
 * Checks the client in use with Google's token endpoint and a made-up code: a known client gets
 * "invalid_grant" (the code is wrong, the client is fine), a wrong id or secret "invalid_client".
 */
export async function testGoogle(actor: Actor) {
  if (testLimit(actor.id))
    throw new ORPCError("TOO_MANY_REQUESTS", { message: "Terlalu banyak uji. Coba lagi nanti." });
  const { client, source } = googleFrom(await loadGoogleSettings());
  if (!client) return { ok: false, message: "Login Google belum diatur. Isi lalu simpan dulu." };
  const { redirectUri } = view(GOOGLE_DEFAULTS);
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: client.clientId,
        client_secret: client.clientSecret,
        code: "fkdm-uji-koneksi",
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const error = ((await res.json().catch(() => ({}))) as { error?: string }).error;
    const via = source === "settings" ? "pengaturan ini" : "GOOGLE_* di server";
    if (error === "invalid_grant")
      return { ok: true, message: `Client ID dan Client Secret diterima Google (${via}).` };
    if (error === "invalid_client" || error === "unauthorized_client")
      return {
        ok: false,
        message: "Google menolak Client ID atau Client Secret. Salin ulang dari Google Cloud.",
      };
    return { ok: false, message: `Jawaban Google tidak terduga: ${error ?? res.status}.` };
  } catch (e) {
    return { ok: false, message: `Tidak bisa menghubungi Google: ${(e as Error).message}` };
  }
}
