// Superadmin settings for the weekly AI analysis: view, save, reveal the key, test, run again.
import {
  aiKeyOf,
  deepseekChat,
  encryptSecret,
  loadAiSettings,
  type StoredAi,
  saveAiSettings,
} from "@fkdm/db";
import type { AiSettingsView, aiSettingsInput, z } from "@fkdm/shared";
import { db } from "./db.ts";
import { type Actor, audit } from "./management.ts";
import { queueAiWeekly } from "./queue.ts";

const view = (s: StoredAi): AiSettingsView => ({
  enabled: s.enabled,
  model: s.model,
  includeExcerpts: s.includeExcerpts,
  minReports: s.minReports,
  hasKey: !!s.apiKeyEnc,
  keyTail: s.keyTail,
  lastRun: s.lastRun,
});

export const getAiSettings = async () => view(await loadAiSettings(db));

export async function saveAi(input: z.output<typeof aiSettingsInput>, actor: Actor) {
  const current = await loadAiSettings(db);
  const next: StoredAi = {
    ...current,
    enabled: input.enabled,
    model: input.model,
    includeExcerpts: input.includeExcerpts,
    minReports: input.minReports,
  };
  if (input.apiKey !== undefined) {
    next.apiKeyEnc = input.apiKey ? encryptSecret(input.apiKey) : null;
    next.keyTail = input.apiKey ? input.apiKey.slice(-4) : null;
  }
  await saveAiSettings(db, next);
  // Never the key itself in the log; only that it changed.
  await audit(actor, "settings.ai", "setting", "ai", {
    enabled: next.enabled,
    model: next.model,
    includeExcerpts: next.includeExcerpts,
    minReports: next.minReports,
    keyChanged: input.apiKey !== undefined,
  });
  return view(next);
}

export async function revealAiKey(actor: Actor) {
  const key = aiKeyOf(await loadAiSettings(db));
  await audit(actor, "settings.ai_reveal", "setting", "ai", {});
  return { apiKey: key };
}

export async function testAi(apiKey: string | undefined) {
  const s = await loadAiSettings(db);
  const key = apiKey || aiKeyOf(s);
  if (!key) return { ok: false, message: "Belum ada kunci API." };
  try {
    await deepseekChat({
      apiKey: key,
      model: s.model,
      system: "Jawab dengan satu kata.",
      user: "Balas: siap",
      maxTokens: 400,
      timeoutMs: 30_000,
    });
    return { ok: true, message: `Tersambung ke DeepSeek (${s.model}).` };
  } catch (error) {
    return { ok: false, message: (error as Error).message };
  }
}

export async function runAi(actor: Actor) {
  await queueAiWeekly();
  await audit(actor, "settings.ai_run", "setting", "ai", {});
  return { ok: true as const };
}
