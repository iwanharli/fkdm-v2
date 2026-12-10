import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index.ts";

export function createDb(url: string) {
  const client = postgres(url);
  return drizzle({ client, schema, casing: "snake_case" });
}

export type Db = ReturnType<typeof createDb>;
export {
  aiKeyOf,
  decryptSecret,
  encryptSecret,
  loadAiSettings,
  type StoredAi,
  saveAiSettings,
} from "./ai-settings.ts";
export { recordAiUsage, recordBalance } from "./ai-usage.ts";
export {
  type AiBalance,
  AiError,
  type AiTokens,
  deepseekBalance,
  deepseekChat,
} from "./deepseek.ts";
export { type SpikeSignal, spikeSignals } from "./early-warning.ts";
export {
  envSmtpHost,
  loadMailSettings,
  type MailTransport,
  mailTransportOf,
  type StoredMail,
  saveMailSettings,
} from "./mail-settings.ts";
export { loadRules } from "./rules.ts";
export {
  loadSentrySettings,
  loadTurnstileSettings,
  type StoredSentry,
  type StoredTurnstile,
  saveSentrySettings,
  saveTurnstileSettings,
  sentryOf,
  turnstileOf,
} from "./security-settings.ts";
export { schema };
