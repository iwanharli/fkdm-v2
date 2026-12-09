// The Google client Better Auth signs in with. It comes from Pengaturan sistem › Login Google
// (settings table, secret encrypted) when switched on, else from GOOGLE_CLIENT_ID/SECRET. Better
// Auth reads clientId/clientSecret each time it talks to Google (auth.ts passes getters), so a
// saved change applies without a restart: refreshGoogle() runs at startup and after each save.
import { decryptSecret, schema } from "@fkdm/db";
import { GOOGLE_SETTING } from "@fkdm/shared";
import { eq } from "drizzle-orm";
import { db } from "./db.ts";

export type StoredGoogle = { enabled: boolean; clientId: string; clientSecretEnc: string | null };
export const GOOGLE_DEFAULTS: StoredGoogle = {
  enabled: false,
  clientId: "",
  clientSecretEnc: null,
};

type Client = { clientId: string; clientSecret: string };

export async function loadGoogleSettings(): Promise<StoredGoogle> {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, GOOGLE_SETTING));
  return { ...GOOGLE_DEFAULTS, ...(row?.value as Partial<StoredGoogle> | undefined) };
}

/** The client described by stored settings (when on and complete), else by the environment. */
export function googleFrom(s: StoredGoogle): {
  client: Client | null;
  source: "settings" | "env" | "none";
} {
  const secret = s.clientSecretEnc ? decryptSecret(s.clientSecretEnc) : null;
  if (s.enabled && s.clientId && secret)
    return { client: { clientId: s.clientId, clientSecret: secret }, source: "settings" };
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: sec } = process.env;
  if (id && sec) return { client: { clientId: id, clientSecret: sec }, source: "env" };
  return { client: null, source: "none" };
}

let current: Client | null = googleFrom(GOOGLE_DEFAULTS).client;

/** The client in use now, or null when Google sign-in is off. */
export const googleClient = () => current;
export const googleEnabled = () => current !== null;

export async function refreshGoogle() {
  current = googleFrom(await loadGoogleSettings()).client;
}
