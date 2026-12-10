// Records of AI use: every call with its tokens and estimated cost, and the account balance
// over time. Written by the worker (weekly analysis) and the API (connection test, usage page).
import { type AiPrices, aiCost } from "@fkdm/shared";
import { desc } from "drizzle-orm";
import { type AiBalance, type AiTokens, deepseekBalance } from "./deepseek.ts";
import type { Db } from "./index.ts";
import * as schema from "./schema/index.ts";

export async function recordAiUsage(
  db: Db,
  row: {
    purpose: "weekly" | "agency" | "issue" | "test";
    model: string;
    prices: AiPrices;
    tokens: AiTokens;
    durationMs: number;
    ok: boolean;
    error?: string | null;
    regionCode?: string | null;
    weekStart?: string | null;
    actorId?: string | null;
  },
) {
  await db.insert(schema.aiUsage).values({
    purpose: row.purpose,
    model: row.model,
    regionCode: row.regionCode ?? null,
    weekStart: row.weekStart ?? null,
    ...row.tokens,
    costUsd: aiCost(row.prices, row.tokens),
    durationMs: Math.round(row.durationMs),
    ok: row.ok,
    error: row.error ?? null,
    actorId: row.actorId ?? null,
  });
}

/**
 * Reads the balance and stores it. A page view stores it only when it changed, so the history
 * holds the moments that matter (spending and top-ups) and not every visit.
 */
export async function recordBalance(
  db: Db,
  apiKey: string,
  reason: "run" | "test" | "page",
): Promise<AiBalance> {
  const balance = await deepseekBalance(apiKey);
  const [last] = await db
    .select({ total: schema.aiBalance.total })
    .from(schema.aiBalance)
    .orderBy(desc(schema.aiBalance.createdAt))
    .limit(1);
  if (reason !== "page" || !last || Math.abs(last.total - balance.total) > 1e-9)
    await db.insert(schema.aiBalance).values({
      currency: balance.currency,
      total: balance.total,
      granted: balance.granted,
      toppedUp: balance.toppedUp,
      reason,
    });
  return balance;
}
