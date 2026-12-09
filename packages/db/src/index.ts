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
  encryptSecret,
  loadAiSettings,
  type StoredAi,
  saveAiSettings,
} from "./ai-settings.ts";
export { AiError, deepseekChat } from "./deepseek.ts";
export { type SpikeSignal, spikeSignals } from "./early-warning.ts";
export { loadRules } from "./rules.ts";
export { schema };
