// Superadmin settings for the weekly AI analysis: view, save, reveal the key, test, run again.
import {
  AiError,
  aiKeyOf,
  deepseekChat,
  encryptSecret,
  loadAiSettings,
  recordAiUsage,
  recordBalance,
  type StoredAi,
  saveAiSettings,
  schema,
} from "@fkdm/db";
import {
  type AiSettingsView,
  type AiUsageReport,
  type aiSettingsInput,
  priceOf,
  type z,
} from "@fkdm/shared";
import { desc, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { type Actor, audit } from "./management.ts";
import { queueAiWeekly } from "./queue.ts";
import { rows, TZ } from "./sql.ts";

const view = (s: StoredAi): AiSettingsView => ({
  enabled: s.enabled,
  model: s.model,
  agencyModel: s.agencyModel,
  includeExcerpts: s.includeExcerpts,
  minReports: s.minReports,
  prices: s.prices,
  lowBalance: s.lowBalance,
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
    agencyModel: input.agencyModel,
    includeExcerpts: input.includeExcerpts,
    minReports: input.minReports,
    prices: input.prices,
    lowBalance: input.lowBalance,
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
    agencyModel: next.agencyModel,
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

export async function testAi(apiKey: string | undefined, actor: Actor) {
  const s = await loadAiSettings(db);
  const key = apiKey || aiKeyOf(s);
  if (!key) return { ok: false, message: "Belum ada kunci API." };
  const started = Date.now();
  const usage = {
    purpose: "test" as const,
    model: s.model,
    prices: priceOf(s.prices, s.model),
    actorId: actor.id,
  };
  try {
    const { tokens } = await deepseekChat({
      apiKey: key,
      model: s.model,
      system: "Jawab dengan satu kata.",
      user: "Balas: siap",
      maxTokens: 400,
      timeoutMs: 30_000,
    });
    await recordAiUsage(db, { ...usage, tokens, durationMs: Date.now() - started, ok: true });
    // Only the stored key's account is tracked; a key being tried out is not saved yet.
    const balance = apiKey ? null : await recordBalance(db, key, "test").catch(() => null);
    return {
      ok: true,
      message: `Tersambung ke DeepSeek (${s.model})${balance ? `. Saldo ${balance.currency} ${balance.total.toFixed(2)}` : ""}.`,
    };
  } catch (error) {
    await recordAiUsage(db, {
      ...usage,
      tokens:
        error instanceof AiError
          ? error.tokens
          : {
              promptTokens: 0,
              cacheHitTokens: 0,
              cacheMissTokens: 0,
              completionTokens: 0,
              reasoningTokens: 0,
            },
      durationMs: Date.now() - started,
      ok: false,
      error: (error as Error).message,
    });
    return { ok: false, message: (error as Error).message };
  }
}

export async function runAi(actor: Actor) {
  await queueAiWeekly();
  await audit(actor, "settings.ai_run", "setting", "ai", {});
  return { ok: true as const };
}

type Totals = AiUsageReport["thisMonth"];
const EMPTY: Totals = {
  calls: 0,
  ok: 0,
  promptTokens: 0,
  cacheHitTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  costUsd: 0,
};
const totalsSql = sql`count(*)::int as calls, count(*) filter (where ok)::int as ok,
  coalesce(sum(prompt_tokens), 0)::int as "promptTokens",
  coalesce(sum(cache_hit_tokens), 0)::int as "cacheHitTokens",
  coalesce(sum(completion_tokens), 0)::int as "completionTokens",
  coalesce(sum(reasoning_tokens), 0)::int as "reasoningTokens",
  coalesce(sum(cost_usd), 0)::float as "costUsd"`;

/** Everything the usage page shows; the balance is read live when a key is stored. */
export async function aiUsageReport(page: number, pageSize: number): Promise<AiUsageReport> {
  const s = await loadAiSettings(db);
  const key = aiKeyOf(s);
  let balanceError: string | null = null;
  let live: Awaited<ReturnType<typeof recordBalance>> | null = null;
  if (key)
    live = await recordBalance(db, key, "page").catch((e: Error) => {
      balanceError = e.message;
      return null;
    });
  else balanceError = "Belum ada kunci API.";

  const u = schema.aiUsage;
  const month = sql`date_trunc('month', now() at time zone ${TZ})`;
  const local = sql`(created_at at time zone ${TZ})`;
  const [
    [thisMonth],
    [lastMonth],
    [allTime],
    daily,
    history,
    [lastStored],
    byScope,
    [avg],
    items,
    [count],
  ] = await Promise.all([
    rows<Totals>(sql`select ${totalsSql} from ${u} where ${local} >= ${month}`),
    rows<Totals>(sql`select ${totalsSql} from ${u}
      where ${local} >= ${month} - interval '1 month' and ${local} < ${month}`),
    rows<Totals>(sql`select ${totalsSql} from ${u}`),
    rows<{ day: string; calls: number; failed: number; costUsd: number }>(sql`
      select to_char(d, 'YYYY-MM-DD') as day,
        (select count(*)::int from ${u} where ${local}::date = d) as calls,
        (select count(*)::int from ${u} where ${local}::date = d and not ok) as failed,
        (select coalesce(sum(cost_usd), 0)::float from ${u} where ${local}::date = d) as "costUsd"
      from generate_series((now() at time zone ${TZ})::date - 29, (now() at time zone ${TZ})::date, interval '1 day') d
      order by d`),
    rows<{ at: string; total: number }>(sql`
      select created_at as at, total from ${schema.aiBalance}
      where created_at >= now() - interval '120 days' order by created_at`),
    db.select().from(schema.aiBalance).orderBy(desc(schema.aiBalance.createdAt)).limit(1),
    rows<{ name: string; calls: number; costUsd: number; tokens: number }>(sql`
      select coalesce(g.name, 'Seluruh Jakarta') as name, count(*)::int as calls,
        coalesce(sum(a.cost_usd), 0)::float as "costUsd",
        coalesce(sum(a.prompt_tokens + a.completion_tokens), 0)::int as tokens
      from ${u} a left join ${schema.regions} g on g.code = a.region_code
      where a.purpose = 'weekly' and (a.created_at at time zone ${TZ}) >= ${month}
      group by 1 order by "costUsd" desc limit 12`),
    rows<{ avg: number | null }>(sql`
      select avg(cost_usd)::float as avg from ${u}
      where purpose = 'weekly' and ok and created_at >= now() - interval '90 days'`),
    rows<AiUsageReport["recent"]["items"][number] & { at: string }>(sql`
      select a.id, a.created_at as at, a.purpose, a.model, g.name as scope,
        a.week_start::text as "weekStart", a.prompt_tokens as "promptTokens",
        a.cache_hit_tokens as "cacheHitTokens", a.completion_tokens as "completionTokens",
        a.reasoning_tokens as "reasoningTokens", a.cost_usd as "costUsd",
        a.duration_ms as "durationMs", a.ok, a.error, us.name as actor
      from ${u} a left join ${schema.regions} g on g.code = a.region_code
      left join ${schema.users} us on us.id = a.actor_id
      order by a.created_at desc limit ${pageSize} offset ${(page - 1) * pageSize}`),
    rows<{ n: number }>(sql`select count(*)::int as n from ${u}`),
  ]);

  // Spent this month according to the balance: the drops between readings (top-ups ignored).
  const points = history.map((h) => ({ at: new Date(h.at), total: Number(h.total) }));
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  let spentThisMonth = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b && b.at >= monthStart && b.total < a.total) spentThisMonth += a.total - b.total;
  }

  return {
    balance: live
      ? { ...live, at: new Date(), live: true }
      : lastStored
        ? {
            currency: lastStored.currency,
            total: lastStored.total,
            granted: lastStored.granted,
            toppedUp: lastStored.toppedUp,
            at: lastStored.createdAt,
            live: false,
            available: true,
          }
        : null,
    balanceError,
    lowBalance: s.lowBalance,
    prices: s.prices,
    model: s.model,
    thisMonth: thisMonth ?? EMPTY,
    lastMonth: lastMonth ?? EMPTY,
    allTime: allTime ?? EMPTY,
    spentThisMonth: Math.round(spentThisMonth * 10000) / 10000,
    avgWeeklyCost: avg?.avg ?? null,
    daily,
    balanceHistory: points,
    byScope: byScope.map((r) => ({
      ...r,
      name: r.name.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. "),
    })),
    recent: {
      items: items.map((i) => ({ ...i, at: new Date(i.at), costUsd: Number(i.costUsd) })),
      total: count?.n ?? 0,
      page,
      pageSize,
    },
  };
}
