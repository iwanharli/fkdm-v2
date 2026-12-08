// Region chat rooms, kept compatible with the rooms v1 created on the production homeserver:
// one room per region, aliased "#<region code>-<slug>:<server>".
import { createHash } from "node:crypto";

/** Matrix user id for an FKDM account: the member code, lower-cased. */
export const mxid = (code: string, server: string) => `@${code.toLowerCase()}:${server}`;

/** FKDM member code from a Matrix user id on our server, or null for anyone else. */
export function codeFromMxid(id: string, server: string): string | null {
  const suffix = `:${server}`;
  if (!id.startsWith("@") || !id.endsWith(suffix)) return null;
  const code = id.slice(1, -suffix.length);
  return code && !code.includes(":") ? code : null;
}

/** "#31.74.02-kec-setiabudi:srv" → "31.74.02"; null when it is not a region room. */
export function aliasRegion(alias: string | null | undefined): string | null {
  return /^#(\d{2}(?:\.\d{2}(?:\.\d{2}(?:\.\d{4})?)?)?)-/.exec(alias ?? "")?.[1] ?? null;
}

const LEVELS = [2, 5, 8, 13];
const parentOf = (code: string) => {
  const i = LEVELS.indexOf(code.length);
  return i > 0 ? code.slice(0, LEVELS[i - 1]) : null;
};

/**
 * The region rooms a user belongs to (v1's rule): their own region and its parent, plus every
 * room one level below. A village has no level below. No region (Jakarta-wide staff) = province.
 */
export function roomScope(regionCode: string | null) {
  const own = regionCode || "31";
  const parent = parentOf(own);
  const codes = own.length === 2 ? [own] : parent ? [parent, own] : [own];
  const childrenOf = own.length === 13 ? null : own;
  return {
    /** Rooms that must exist; created when missing. */
    codes,
    includes: (room: string) =>
      codes.includes(room) || (!!childrenOf && parentOf(room) === childrenOf),
  };
}

/** Name, alias and topic for a new region room, the same way v1 built them. */
export function roomFor(code: string, regionName: string) {
  const prefix = { 2: "Prov", 5: "", 8: "Kec", 13: "Kel" }[code.length] ?? "";
  const name = [
    prefix,
    regionName
      .replace(/daerah khusus ibukota/gi, "DKI")
      .replace(/administrasi/gi, "")
      .replace(/kabupaten/gi, "Kab"),
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const alias = `${code}-${name}`
    .toLowerCase()
    .replace(/ /g, "-")
    .replace(/-+/g, "-")
    .replace(/[^a-z0-9\-_.]/g, "");
  return { name: `${name} - ${code}`, alias, topic: `${code} ${name}` };
}

/**
 * Signature the chat client's /silent-login checks, so only links made by this server log in:
 * sha256(userId + deviceId + unix seconds + shared key), as in v1.
 */
export const silentLoginHash = (userId: string, deviceId: string, timestamp: number, key: string) =>
  createHash("sha256").update(`${userId}${deviceId}${timestamp}${key}`).digest("hex");
