// Weekly report summaries per scope (Jakarta-wide and each staff member's region), written by AI
// when GOOGLE_GENERATIVE_AI_API_KEY is set and by a template otherwise. Run every Monday for the
// week that just ended (see ../index.ts) or by hand: pnpm --filter @fkdm/worker ai:weekly.
import { google } from "@ai-sdk/google";
import { schema } from "@fkdm/db";
import { redactText, topPhrases } from "@fkdm/shared";
import { generateText } from "ai";
import { and, eq, isNull, type SQL, sql } from "drizzle-orm";
import { db } from "../db.ts";
import {
  cleanSummary,
  type Facts,
  SYSTEM_PROMPT,
  summaryPrompt,
  templateSummary,
} from "./summary-text.ts";

const MODEL = process.env.AI_MODEL ?? "gemini-2.5-flash";
const TZ = "Asia/Jakarta";

const rows = async <T>(q: SQL) => (await db.execute(q)) as unknown as T[];

/** Monday (YYYY-MM-DD, WIB) of the week before the one `now` falls in. */
export function lastWeekStart(now = new Date()) {
  const wib = new Date(now.getTime() + 7 * 3_600_000);
  const day = (wib.getUTCDay() + 6) % 7; // Monday = 0
  wib.setUTCDate(wib.getUTCDate() - day - 7);
  return wib.toISOString().slice(0, 10);
}

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Jakarta-wide plus every region a staff member is limited to (what their analysis page shows). */
export async function summaryScopes(): Promise<(string | null)[]> {
  const found = await rows<{ code: string }>(sql`
    select distinct region_code as code from ${schema.users}
    where role in ('admin', 'viewer') and status = 'active' and deleted_at is null and region_code is not null`);
  return [null, ...found.map((r) => r.code).sort()];
}

async function buildFacts(scope: string | null, weekStart: string) {
  const inScope = scope ? sql`g.path <@ ${scope}::ltree` : sql`true`;
  const week = (start: string) =>
    sql`r.created_at >= (${start}::date)::timestamp at time zone ${TZ}
      and r.created_at < (${start}::date + 7)::timestamp at time zone ${TZ}`;
  const from = sql`from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code`;
  const where = (start: string) =>
    sql`where r.deleted_at is null and ${inScope} and ${week(start)}`;
  // Regions are named one level below the scope: cities for Jakarta, districts for a city, ...
  const len = !scope ? 5 : scope.length < 8 ? 8 : 13;

  const [[totals], [previous], categories, regions, texts] = await Promise.all([
    rows<{ total: number; urgent: number; accepted: number; rejected: number }>(sql`
      select count(*)::int as total, count(*) filter (where r.urgency = 'high')::int as urgent,
        count(*) filter (where r.status = 'accepted')::int as accepted,
        count(*) filter (where r.status = 'rejected')::int as rejected
      ${from} ${where(weekStart)}`),
    rows<{ total: number }>(
      sql`select count(*)::int as total ${from} ${where(addDays(weekStart, -7))}`,
    ),
    // Field level: the category's ancestor just below its root (the root itself for v1's two levels).
    rows<{ id: string; name: string; count: number }>(sql`
      select coalesce(case when gp.id is not null then p.id end, c.id)::text as id,
        coalesce(case when gp.id is not null then p.name end, c.name) as name, count(*)::int as count
      ${from}
      join ${schema.categories} c on c.id = r.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      left join ${schema.categories} gp on gp.id = p.parent_id
      ${where(weekStart)}
      group by 1, 2 order by count desc, name limit 3`),
    rows<{ name: string; count: number }>(sql`
      select a.name, count(*)::int as count ${from}
      join ${schema.regions} a on a.code = left(r.region_code, ${len}) and length(r.region_code) >= ${len}
      ${where(weekStart)}
      group by a.name order by count desc, a.name limit 3`),
    rows<{ text: string; categoryId: string | null }>(sql`
      select r.title || '. ' || r.description as text, r.category_id::text as "categoryId"
      ${from} ${where(weekStart)} order by r.created_at desc limit 300`),
  ]);
  const t = totals ?? { total: 0, urgent: 0, accepted: 0, rejected: 0 };
  const prev = previous?.total ?? 0;
  const facts: Facts = {
    ...t,
    previousTotal: prev,
    changePercent: prev ? Math.round(((t.total - prev) / prev) * 1000) / 10 : null,
    topCategories: categories.map(({ name, count }) => ({ name, count })),
    topRegions: regions.map((r) => ({
      name: r.name.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. "),
      count: r.count,
    })),
    keywords: topPhrases(
      texts.map((x) => ({ text: x.text })),
      8,
    ).map((p) => p.phrase),
  };
  return { facts, texts };
}

async function scopeName(scope: string | null) {
  if (!scope) return "DKI Jakarta";
  const [r] = await db
    .select({ name: schema.regions.name })
    .from(schema.regions)
    .where(eq(schema.regions.code, scope));
  return (r?.name ?? scope)
    .replace("Kota Administrasi ", "")
    .replace("Kabupaten Administrasi ", "Kab. ");
}

const scopeIs = (scope: string | null) =>
  scope === null ? isNull(schema.aiSummaries.regionCode) : eq(schema.aiSummaries.regionCode, scope);

/**
 * Writes (or rewrites) one scope's summary for one week. An AI-written summary is kept unless
 * `force`; a template one is upgraded once AI is available.
 */
export async function summarizeWeek(scope: string | null, weekStart: string, force = false) {
  const [existing] = await db
    .select({ provider: schema.aiSummaries.provider })
    .from(schema.aiSummaries)
    .where(
      and(
        scopeIs(scope),
        eq(schema.aiSummaries.weekStart, weekStart),
        eq(schema.aiSummaries.status, "ready"),
      ),
    );
  const aiEnabled = !!process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (existing && !force && (existing.provider !== "template" || !aiEnabled))
    return { skipped: true as const };

  const name = await scopeName(scope);
  const { facts, texts } = await buildFacts(scope, weekStart);
  const [prev] = await db
    .select({ summary: schema.aiSummaries.summary })
    .from(schema.aiSummaries)
    .where(
      and(
        scopeIs(scope),
        eq(schema.aiSummaries.weekStart, addDays(weekStart, -7)),
        eq(schema.aiSummaries.status, "ready"),
      ),
    );

  let summary = templateSummary(facts, name);
  let provider = "template";
  if (aiEnabled && facts.total) {
    try {
      const { text } = await generateText({
        model: google(MODEL),
        system: SYSTEM_PROMPT,
        prompt: summaryPrompt({
          scopeName: name,
          weekStart,
          weekEnd: addDays(weekStart, 6),
          facts,
          excerpts: texts.slice(0, 5).map((x) => redactText(x.text)),
          previous: prev?.summary ?? null,
        }),
        maxRetries: 2,
        abortSignal: AbortSignal.timeout(60_000),
      });
      const clean = cleanSummary(text);
      if (clean.length > 40) {
        summary = clean;
        provider = `google:${MODEL}`;
      }
    } catch (error) {
      // Quota or outage: keep the template now, a later run upgrades it.
      console.error(
        `AI summary failed for ${scope ?? "jakarta"} ${weekStart}:`,
        (error as Error).message,
      );
    }
  }

  const values = {
    weekEnd: addDays(weekStart, 6),
    status: "ready" as const,
    provider,
    summary,
    facts,
    generatedAt: new Date(),
  };
  await db
    .insert(schema.aiSummaries)
    .values({ regionCode: scope, weekStart, ...values })
    .onConflictDoUpdate({
      target: [schema.aiSummaries.regionCode, schema.aiSummaries.weekStart],
      set: values,
    });
  return { skipped: false as const, provider };
}

/** Every scope for the given weeks (newest first); returns how many were written. */
export async function summarizeWeeks(weekStarts: string[], force = false) {
  const scopes = await summaryScopes();
  let written = 0;
  for (const week of weekStarts)
    for (const scope of scopes) {
      const r = await summarizeWeek(scope, week, force);
      if (!r.skipped) {
        written += 1;
        console.log(`summary ${week} ${scope ?? "jakarta"}: ${r.provider}`);
      }
    }
  return written;
}
