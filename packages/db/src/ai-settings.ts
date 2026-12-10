// The weekly AI analysis settings in the `settings` table. The API key is stored encrypted
// (AES-256-GCM) with a key derived from BETTER_AUTH_SECRET, so a database dump alone does not
// reveal it; the API (settings page) and the worker (analysis) both read it here.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import {
  AI_SETTING,
  type AiPriceTable,
  DEFAULT_AI_AGENCY_MODEL,
  DEFAULT_AI_LOW_BALANCE,
  DEFAULT_AI_MIN_REPORTS,
  DEFAULT_AI_MODEL,
  DEFAULT_AI_PRICES,
} from "@fkdm/shared";
import { eq } from "drizzle-orm";
import type { Db } from "./index.ts";
import * as schema from "./schema/index.ts";

export type StoredAi = {
  enabled: boolean;
  model: string;
  agencyModel: string;
  includeExcerpts: boolean;
  minReports: number;
  prices: AiPriceTable;
  lowBalance: number;
  /** base64(iv | tag | ciphertext) */
  apiKeyEnc: string | null;
  keyTail: string | null;
  lastRun: { at: string; ok: boolean; message: string } | null;
};

const DEFAULTS: StoredAi = {
  enabled: true,
  model: DEFAULT_AI_MODEL,
  agencyModel: DEFAULT_AI_AGENCY_MODEL,
  includeExcerpts: false,
  minReports: DEFAULT_AI_MIN_REPORTS,
  prices: DEFAULT_AI_PRICES,
  lowBalance: DEFAULT_AI_LOW_BALANCE,
  apiKeyEnc: null,
  keyTail: null,
  lastRun: null,
};

function secretKey() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  return createHash("sha256").update(`fkdm-settings:${secret}`).digest();
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** null when the value cannot be decrypted (e.g. the server secret changed). */
export function decryptSecret(enc: string): string | null {
  try {
    const raw = Buffer.from(enc, "base64");
    const decipher = createDecipheriv("aes-256-gcm", secretKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export async function loadAiSettings(db: Db): Promise<StoredAi> {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, AI_SETTING));
  const stored = row?.value as Partial<StoredAi> | undefined;
  return { ...DEFAULTS, ...stored, prices: { ...DEFAULT_AI_PRICES, ...stored?.prices } };
}

export async function saveAiSettings(db: Db, value: StoredAi) {
  await db
    .insert(schema.settings)
    .values({ key: AI_SETTING, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

/** The decrypted key, or null when none is stored or it cannot be read. */
export const aiKeyOf = (s: StoredAi) => (s.apiKeyEnc ? decryptSecret(s.apiKeyEnc) : null);
