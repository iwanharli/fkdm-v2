// Street name at a point for the report form, from LocationIQ (OpenStreetMap data, free tier of
// 5,000 lookups a day). The superadmin sets the key under Pengaturan › Lokasi (stored encrypted;
// LOCATIONIQ_KEY in .env is the fallback). Answers are cached per ~10 m so the quota lasts. Any
// failure (off, no key, quota spent, timeout) answers null and the form falls back to Mapbox.
import { decryptSecret, encryptSecret, schema } from "@fkdm/db";
import {
  GEOCODE_SETTING,
  type GeocodeSettingsView,
  type geocodeSettingsInput,
  type z,
} from "@fkdm/shared";
import { eq } from "drizzle-orm";
import { db } from "./db.ts";
import { type Actor, audit } from "./management.ts";
import { rateLimiter } from "./rate-limit.ts";
import { type Address, streetText } from "./street-text.ts";

type Stored = { enabled: boolean; apiKeyEnc: string | null; keyTail: string | null };
const DEFAULTS: Stored = { enabled: true, apiKeyEnc: null, keyTail: null };

const CACHE_MAX = 5000;
const CACHE_MS = 7 * 24 * 60 * 60_000;
const cache = new Map<string, { text: string | null; at: number }>();
const perUser = rateLimiter(120, 60 * 60_000);
/** Set when LocationIQ says the quota is spent: no calls until then. */
let pausedUntil = 0;

/** Today's use in this process, reset at midnight WIB. */
const today = { day: "", lookups: 0, cached: 0, fallbacks: 0 };
function rollDay() {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  if (today.day !== day) Object.assign(today, { day, lookups: 0, cached: 0, fallbacks: 0 });
}
function count(kind: "lookups" | "cached" | "fallbacks") {
  rollDay();
  today[kind]++;
}

// The settings are read at most once a minute: the form asks for every pin move.
let loaded: { at: number; value: Stored } | null = null;
async function load(fresh = false): Promise<Stored> {
  if (!fresh && loaded && Date.now() - loaded.at < 60_000) return loaded.value;
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, GEOCODE_SETTING));
  const value = { ...DEFAULTS, ...(row?.value as Partial<Stored> | undefined) };
  loaded = { at: Date.now(), value };
  return value;
}

const keyOf = (s: Stored) =>
  (s.apiKeyEnc ? decryptSecret(s.apiKeyEnc) : null) ?? process.env.LOCATIONIQ_KEY ?? null;

/**
 * LocationIQ accounts live in one region (US or EU) and a key only works there: try both, then
 * remember the one that answered for this key.
 */
const HOSTS = ["us1", "eu1"] as const;
const hostOf = new Map<string, (typeof HOSTS)[number]>();

/** One LocationIQ reverse lookup. Throws with a readable message on failure. */
async function lookup(key: string, lat: number, lng: number): Promise<string | null> {
  const known = hostOf.get(key);
  for (const host of known ? [known] : HOSTS) {
    const url = `https://${host}.locationiq.com/v1/reverse?key=${encodeURIComponent(key)}&lat=${lat}&lon=${lng}&format=json&accept-language=id&zoom=18`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    // Wrong region answers "Invalid key": try the other one.
    if ((res.status === 401 || res.status === 403) && !known) continue;
    if (res.status === 429) {
      // Daily quota or per-second limit: rest a while, the form uses Mapbox meanwhile.
      pausedUntil = Date.now() + 10 * 60_000;
      throw new Error("Kuota LocationIQ habis atau terlalu banyak permintaan.");
    }
    if (res.status === 401 || res.status === 403) throw new Error("Kunci LocationIQ tidak valid.");
    hostOf.set(key, host);
    // 404: no address at this point, a normal answer.
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`LocationIQ menjawab ${res.status}.`);
    const data = (await res.json()) as { address?: Address };
    return streetText(data.address);
  }
  throw new Error("Kunci LocationIQ tidak valid di region AS maupun EU.");
}

export async function streetAt(lat: number, lng: number, userId: string) {
  const s = await load();
  const key = s.enabled ? keyOf(s) : null;
  if (!key || Date.now() < pausedUntil) {
    count("fallbacks");
    return null;
  }
  const at = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = cache.get(at);
  if (hit && Date.now() - hit.at < CACHE_MS) {
    count("cached");
    return hit.text ? { text: hit.text } : null;
  }
  if (perUser(userId)) {
    count("fallbacks");
    return null;
  }
  try {
    const text = await lookup(key, lat, lng);
    count("lookups");
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(at, { text, at: Date.now() });
    return text ? { text } : null;
  } catch {
    count("fallbacks");
    return null;
  }
}

// ---------------- Superadmin settings ----------------

const view = (s: Stored): GeocodeSettingsView => {
  rollDay();
  return {
    enabled: s.enabled,
    hasKey: !!s.apiKeyEnc,
    keyTail: s.keyTail,
    envKey: !s.apiKeyEnc && !!process.env.LOCATIONIQ_KEY,
    today: { lookups: today.lookups, cached: today.cached, fallbacks: today.fallbacks },
    pausedUntil: Date.now() < pausedUntil ? new Date(pausedUntil).toISOString() : null,
  };
};

export const getGeocodeSettings = async () => view(await load(true));

export async function saveGeocode(input: z.output<typeof geocodeSettingsInput>, actor: Actor) {
  const next: Stored = { ...(await load(true)), enabled: input.enabled };
  if (input.apiKey !== undefined) {
    next.apiKeyEnc = input.apiKey ? encryptSecret(input.apiKey) : null;
    next.keyTail = input.apiKey ? input.apiKey.slice(-4) : null;
    pausedUntil = 0; // A new key may have its own quota.
  }
  await db
    .insert(schema.settings)
    .values({ key: GEOCODE_SETTING, value: next })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: next } });
  loaded = { at: Date.now(), value: next };
  await audit(actor, "settings.geocode", "setting", GEOCODE_SETTING, {
    enabled: next.enabled,
    keyChanged: input.apiKey !== undefined,
  });
  return view(next);
}

export async function revealGeocodeKey(actor: Actor) {
  const s = await load(true);
  await audit(actor, "settings.geocode_reveal", "setting", GEOCODE_SETTING, {});
  return { apiKey: s.apiKeyEnc ? decryptSecret(s.apiKeyEnc) : null };
}

/** Looks up a known point in Jakarta (Monas) with the given or the stored key. */
export async function testGeocode(apiKey: string | undefined) {
  const key = apiKey || keyOf(await load(true));
  if (!key) return { ok: false, message: "Belum ada kunci LocationIQ." };
  try {
    const text = await lookup(key, -6.1754, 106.8272);
    return {
      ok: true,
      message: `Tersambung ke LocationIQ. Contoh di Monas: ${text ?? "tanpa nama jalan"}.`,
    };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}
