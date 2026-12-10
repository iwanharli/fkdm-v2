// Cloudflare Turnstile on sign-in and forgotten password: the browser shows the widget with the
// site key and sends its token; we check the token with Cloudflare here. Off (no keys): no check.
import { loadTurnstileSettings, turnstileOf } from "@fkdm/db";
import { db } from "./db.ts";

const VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const CACHE_MS = 60_000;

let cache: { at: number; value: ReturnType<typeof turnstileOf> } | null = null;

/** The keys in use (cached for a minute; a save clears it). */
export async function turnstileConfig() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const value = turnstileOf(await loadTurnstileSettings(db));
  cache = { at: Date.now(), value };
  return value;
}
export const forgetTurnstile = () => {
  cache = null;
};

/** Cloudflare's answer for a token (and the secret it was checked with). */
export async function siteverify(secret: string, token: string, ip?: string) {
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  const res = await fetch(VERIFY, { method: "POST", body, signal: AbortSignal.timeout(8000) });
  return (await res.json()) as { success: boolean; "error-codes"?: string[] };
}

/** True when the check is off, or the token passes. Cloudflare unreachable: let it pass. */
export async function passesTurnstile(token: string | undefined, ip?: string) {
  const config = await turnstileConfig();
  if (!config) return true;
  if (!token) return false;
  try {
    return (await siteverify(config.secret, token, ip)).success;
  } catch (error) {
    // A Cloudflare outage must not lock everyone out; rate limits still apply.
    console.error("turnstile unreachable", error);
    return true;
  }
}

export const CAPTCHA_FAILED = {
  code: "CAPTCHA_FAILED",
  message: "Verifikasi keamanan gagal. Muat ulang halaman lalu coba lagi.",
};
