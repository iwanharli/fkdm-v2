// Street name at a point for the report form, from LocationIQ (OpenStreetMap data, free tier of
// 5,000 lookups a day). The key stays on the server; answers are cached per ~10 m so the quota
// lasts. Any failure (no key, quota spent, timeout) answers null and the form falls back to Mapbox.
import { rateLimiter } from "./rate-limit.ts";

const KEY = process.env.LOCATIONIQ_KEY;
const CACHE_MAX = 5000;
const CACHE_MS = 7 * 24 * 60 * 60_000;
const cache = new Map<string, { text: string | null; at: number }>();
const perUser = rateLimiter(120, 60 * 60_000);
/** Set when LocationIQ says the quota is spent: no calls until then. */
let pausedUntil = 0;

type Address = { road?: string; house_number?: string; city_block?: string; quarter?: string };

/** "Jalan Kemang VI No. 5, RW 05" from a LocationIQ/Nominatim address; null without a road. */
export function streetText(a: Address | undefined): string | null {
  if (!a?.road) return null;
  const road = a.house_number ? `${a.road} No. ${a.house_number}` : a.road;
  const rw = [a.city_block, a.quarter].find((v) => v && /^RW\b/i.test(v));
  return rw ? `${road}, ${rw}` : road;
}

export async function streetAt(lat: number, lng: number, userId: string) {
  if (!KEY || Date.now() < pausedUntil) return null;
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.text ? { text: hit.text } : null;
  if (perUser(userId)) return null;

  try {
    const url = `https://us1.locationiq.com/v1/reverse?key=${KEY}&lat=${lat}&lon=${lng}&format=json&accept-language=id&zoom=18`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (res.status === 429) {
      // Daily quota or per-second limit: rest a while, the form uses Mapbox meanwhile.
      pausedUntil = Date.now() + 10 * 60_000;
      return null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: Address };
    const text = streetText(data.address);
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, { text, at: Date.now() });
    return text ? { text } : null;
  } catch {
    return null;
  }
}
