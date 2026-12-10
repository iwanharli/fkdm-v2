// Weekly analysis per scope (Jakarta-wide and each staff member's region), written by DeepSeek
// when a superadmin has set an API key (Pengaturan › AI) and by a template otherwise. Run every
// Monday for the week that just ended (see ../index.ts) or by hand: pnpm --filter @fkdm/worker ai:weekly.
import {
  AiError,
  aiKeyOf,
  deepseekChat,
  loadAiSettings,
  loadRules,
  recordAiUsage,
  recordBalance,
  saveAiSettings,
  schema,
  spikeSignals,
} from "@fkdm/db";
import {
  alertness,
  keywordTokens,
  priceOf,
  redactText,
  topPhrases,
  type WeeklyAnalysis,
  weeklyAnalysis,
} from "@fkdm/shared";
import { and, eq, isNull, type SQL, sql } from "drizzle-orm";
import { db } from "../db.ts";
import { recurringHotspots } from "./hotspots.ts";
import {
  ANALYSIS_SYSTEM_PROMPT,
  analysisPrompt,
  type DeepFacts,
  type Facts,
  parseAnalysis,
  repairPrompt,
  templateSummary,
  unknownNumbers,
} from "./summary-text.ts";

const TZ = "Asia/Jakarta";
const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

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
  const settings = await loadAiSettings(db);
  const aiEnabled = settings.enabled && !!settings.apiKeyEnc;
  if (existing && !force && (existing.provider !== "template" || !aiEnabled))
    return { skipped: true as const };

  const name = await scopeName(scope);
  const { facts, texts } = await buildFacts(scope, weekStart);
  const [prev] = await db
    .select({ summary: schema.aiSummaries.summary, analysis: schema.aiSummaries.analysis })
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
  let analysis: WeeklyAnalysis | null = null;
  const ai = await loadAiSettings(db);
  const apiKey = ai.enabled ? aiKeyOf(ai) : null;
  // Quiet weeks get the template: an AI call adds little to a handful of reports.
  if (apiKey && facts.total >= ai.minReports) {
    const previous = weeklyAnalysis.safeParse(prev?.analysis).data ?? null;
    const deep = await deepFacts(scope, weekStart, name, facts, previous);
    const usage = {
      purpose: "weekly" as const,
      model: ai.model,
      prices: priceOf(ai.prices, ai.model),
      regionCode: scope,
      weekStart,
    };
    // Every call is recorded with its tokens, whether it worked or not.
    const ask = async (user: string) => {
      const started = Date.now();
      const done = (tokens: Parameters<typeof recordAiUsage>[1]["tokens"], error: string | null) =>
        recordAiUsage(db, {
          ...usage,
          tokens,
          durationMs: Date.now() - started,
          ok: !error,
          error,
        });
      try {
        const answer = await deepseekChat({
          apiKey,
          model: ai.model,
          system: ANALYSIS_SYSTEM_PROMPT,
          user,
          json: true,
          // The model reasons before it answers; 8000 tokens cut long weeks off mid-answer.
          maxTokens: 16000,
          timeoutMs: 240_000,
        });
        return { answer, done };
      } catch (error) {
        await done(
          error instanceof AiError
            ? error.tokens
            : {
                promptTokens: 0,
                cacheHitTokens: 0,
                cacheMissTokens: 0,
                completionTokens: 0,
                reasoningTokens: 0,
              },
          (error as Error).message,
        );
        throw error;
      }
    };
    const ctx = {
      codes: new Set([
        ...deep.reports.map((r) => r.code),
        ...deep.hotspots.flatMap((h) => h.codes),
      ]),
      owners: deep.agencies.map((x) => x.name),
    };
    const problemOf = (a: WeeklyAnalysis | null) => {
      if (!a) return "Jawaban tidak sesuai format JSON analisis.";
      const unknown = unknownNumbers(a, deep);
      return unknown.length
        ? `Angka berikut tidak ada di data: ${unknown.join(", ")}. Hapus atau ganti dengan angka dari data.`
        : null;
    };
    const user = analysisPrompt({
      facts: deep,
      // Report text leaves the server only when a superadmin allowed it, and redacted.
      excerpts: ai.includeExcerpts ? texts.slice(0, 12).map((x) => redactText(x.text)) : [],
      previous: prev?.summary ?? null,
    });

    const first = await ask(user);
    analysis = parseAnalysis(first.answer.text, ctx);
    const problem = problemOf(analysis);
    await first.done(
      first.answer.tokens,
      analysis ? null : "Jawaban AI tidak sesuai format analisis",
    );
    // One automatic repair: a broken format, or numbers that are not in the data.
    if (problem) {
      const second = await ask(`${user}\n\n${repairPrompt(first.answer.text, problem)}`).catch(
        () => null,
      );
      const fixed = second ? parseAnalysis(second.answer.text, ctx) : null;
      await second?.done(
        second.answer.tokens,
        fixed ? null : "Perbaikan jawaban AI tidak sesuai format analisis",
      );
      if (fixed && (!analysis || problemOf(fixed) === null)) analysis = fixed;
    }
    if (!analysis) throw new Error("Jawaban AI tidak sesuai format analisis");
    // What still does not match is shown on the page, so a reader can check it.
    analysis = { ...analysis, unknownNumbers: unknownNumbers(analysis, deep).slice(0, 20) };
    summary = analysis.summary;
    provider = `deepseek:${ai.model}`;
  }

  const values = {
    weekEnd: addDays(weekStart, 6),
    status: "ready" as const,
    provider,
    summary,
    facts,
    analysis,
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

/**
 * Every scope for the given weeks (newest first); returns how many were written. A failed AI call
 * keeps the template for that scope (a later run upgrades it); the outcome is shown on the
 * settings page.
 */
export async function summarizeWeeks(weekStarts: string[], force = false) {
  const scopes = await summaryScopes();
  let written = 0;
  let failed: string | null = null;
  // The balance before and after, so the usage page shows what the run really cost.
  const before = await loadAiSettings(db);
  const key = before.enabled ? aiKeyOf(before) : null;
  if (key) await recordBalance(db, key, "run").catch(() => {});
  for (const week of weekStarts)
    for (const scope of scopes) {
      try {
        const r = await summarizeWeek(scope, week, force);
        if (!r.skipped) {
          written += 1;
          console.log(`summary ${week} ${scope ?? "jakarta"}: ${r.provider}`);
        }
      } catch (error) {
        failed ??= (error as Error).message;
        console.error(
          `AI analysis failed for ${scope ?? "jakarta"} ${week}:`,
          (error as Error).message,
        );
        // Keep a readable summary for that scope anyway.
        await summarizeTemplate(scope, week);
      }
    }
  if (key) await recordBalance(db, key, "run").catch(() => {});
  const settings = await loadAiSettings(db);
  if (settings.apiKeyEnc)
    await saveAiSettings(db, {
      ...settings,
      lastRun: {
        at: new Date().toISOString(),
        ok: !failed,
        message: failed ?? `${written} analisis ditulis untuk pekan ${weekStarts.join(", ")}.`,
      },
    });
  return written;
}

/** The plain template for one scope and week, when the AI call failed. */
async function summarizeTemplate(scope: string | null, weekStart: string) {
  const { facts } = await buildFacts(scope, weekStart);
  const values = {
    weekEnd: addDays(weekStart, 6),
    status: "ready" as const,
    provider: "template",
    summary: templateSummary(facts, await scopeName(scope)),
    facts,
    analysis: null,
    generatedAt: new Date(),
  };
  await db
    .insert(schema.aiSummaries)
    .values({ regionCode: scope, weekStart, ...values })
    .onConflictDoUpdate({
      target: [schema.aiSummaries.regionCode, schema.aiSummaries.weekStart],
      set: values,
    });
}

/** The richer numbers the AI analysis is written from (see DeepFacts). */
async function deepFacts(
  scope: string | null,
  weekStart: string,
  name: string,
  facts: Facts,
  previous: WeeklyAnalysis | null = null,
): Promise<DeepFacts> {
  const inScope = scope ? sql`g.path <@ ${scope}::ltree` : sql`true`;
  const from = sql`from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code`;
  const live = sql`r.deleted_at is null and ${inScope}`;
  const week = (start: string) =>
    sql`r.created_at >= (${start}::date)::timestamp at time zone ${TZ}
      and r.created_at < (${start}::date + 7)::timestamp at time zone ${TZ}`;
  const prevStart = addDays(weekStart, -7);
  const len = !scope ? 5 : scope.length < 8 ? 8 : 13;
  const rules = await loadRules(db);
  const sla = sql`make_interval(hours => case when r.urgency = 'high'
    then ${rules.sla.high}::int else ${rules.sla.normal}::int end)`;
  const field = sql`coalesce(case when gp.id is not null then p.name end, c.name, 'Tanpa kategori')`;
  const cats = sql`left join ${schema.categories} c on c.id = r.category_id
    left join ${schema.categories} p on p.id = c.parent_id
    left join ${schema.categories} gp on gp.id = p.parent_id`;

  const [
    trend,
    perDay,
    fields,
    regions,
    timing,
    [review],
    [people],
    recent,
    earlier,
    signals,
    hotspots,
    fieldWeeks,
    regionWeeks,
    weekReports,
    agencies,
  ] = await Promise.all([
    rows<{ weekStart: string; total: number }>(sql`
        select to_char(w, 'YYYY-MM-DD') as "weekStart", (select count(*)::int ${from}
          where ${live} and r.created_at >= w::timestamp at time zone ${TZ}
            and r.created_at < (w + interval '7 days')::timestamp at time zone ${TZ}) as total
        from generate_series(${addDays(weekStart, -28)}::date, ${weekStart}::date, interval '7 days') w
        order by w`),
    rows<{ day: string; count: number }>(sql`
        select to_char(d, 'YYYY-MM-DD') as day, (select count(*)::int ${from}
          where ${live} and r.created_at >= d::timestamp at time zone ${TZ}
            and r.created_at < (d + interval '1 day')::timestamp at time zone ${TZ}) as count
        from generate_series(${weekStart}::date, ${addDays(weekStart, 6)}::date, interval '1 day') d
        order by d`),
    rows<{ name: string; count: number; previous: number; urgent: number }>(sql`
        select ${field} as name,
          count(*) filter (where ${week(weekStart)})::int as count,
          count(*) filter (where ${week(prevStart)})::int as previous,
          count(*) filter (where ${week(weekStart)} and r.urgency = 'high')::int as urgent
        ${from} ${cats}
        where ${live} and r.created_at >= (${prevStart}::date)::timestamp at time zone ${TZ}
        group by 1 order by count desc, previous desc limit 8`),
    rows<{ name: string; count: number; previous: number; urgent: number }>(sql`
        select a.name,
          count(*) filter (where ${week(weekStart)})::int as count,
          count(*) filter (where ${week(prevStart)})::int as previous,
          count(*) filter (where ${week(weekStart)} and r.urgency = 'high')::int as urgent
        ${from} join ${schema.regions} a on a.code = left(r.region_code, ${len}) and length(r.region_code) >= ${len}
        where ${live} and r.created_at >= (${prevStart}::date)::timestamp at time zone ${TZ}
        group by a.name order by count desc, previous desc limit 8`),
    rows<{ dow: number; hour: number; count: number }>(sql`
        select extract(dow from r.occurred_at at time zone ${TZ})::int as dow,
          extract(hour from r.occurred_at at time zone ${TZ})::int as hour, count(*)::int as count
        ${from} where ${live} and ${week(weekStart)} group by 1, 2`),
    rows<{ waiting: number; late: number; urgent: number; median: number | null }>(sql`
        select count(*) filter (where r.status = 'submitted')::int as waiting,
          count(*) filter (where r.status = 'submitted' and r.created_at < now() - ${sla})::int as late,
          count(*) filter (where r.status = 'submitted' and r.urgency = 'high')::int as urgent,
          (percentile_cont(0.5) within group (order by extract(epoch from r.reviewed_at - r.created_at) / 3600)
            filter (where r.reviewed_at is not null and ${week(weekStart)}))::float as median
        ${from} where ${live}`),
    rows<{ active: number; fresh: number }>(sql`
        select count(distinct r.reporter_id)::int as active,
          count(distinct r.reporter_id) filter (where not exists (
            select 1 from ${schema.reports} e where e.reporter_id = r.reporter_id
              and e.deleted_at is null and e.created_at < r.created_at))::int as fresh
        ${from} where ${live} and ${week(weekStart)}`),
    rows<{ text: string }>(sql`select r.title || '. ' || r.description as text ${from}
        where ${live} and ${week(weekStart)} order by r.created_at desc limit 300`),
    rows<{ text: string }>(sql`select r.title || '. ' || r.description as text ${from}
        where ${live} and r.created_at >= (${addDays(weekStart, -28)}::date)::timestamp at time zone ${TZ}
          and r.created_at < (${weekStart}::date)::timestamp at time zone ${TZ}
        order by r.created_at desc limit 600`),
    spikeSignals(db, scope),
    recurringHotspots(scope, weekStart),
    // Counts per field and per region in each of the 12 weeks before (the usual level).
    rows<{ name: string; wk: number; count: number }>(sql`
      select ${field} as name, floor(extract(epoch from r.created_at - (${addDays(weekStart, -84)}::date)::timestamp at time zone ${TZ}) / 604800)::int as wk,
        count(*)::int as count
      ${from} ${cats}
      where ${live} and r.created_at >= (${addDays(weekStart, -84)}::date)::timestamp at time zone ${TZ}
        and r.created_at < (${weekStart}::date)::timestamp at time zone ${TZ}
      group by 1, 2`),
    rows<{ name: string; wk: number; count: number }>(sql`
      select a.name, floor(extract(epoch from r.created_at - (${addDays(weekStart, -84)}::date)::timestamp at time zone ${TZ}) / 604800)::int as wk,
        count(*)::int as count
      ${from} join ${schema.regions} a on a.code = left(r.region_code, ${len}) and length(r.region_code) >= ${len}
      where ${live} and r.created_at >= (${addDays(weekStart, -84)}::date)::timestamp at time zone ${TZ}
        and r.created_at < (${weekStart}::date)::timestamp at time zone ${TZ}
      group by 1, 2`),
    // This week's reports without their text (only phrases shared by several reports go out).
    rows<{
      code: string;
      dow: number;
      hour: number;
      place: string;
      field: string;
      category: string;
      urgent: boolean;
      text: string;
    }>(sql`
      select r.code, extract(dow from r.occurred_at at time zone ${TZ})::int as dow,
        extract(hour from r.occurred_at at time zone ${TZ})::int as hour, g.name as place,
        ${field} as field, coalesce(c.name, 'Tanpa kategori') as category,
        r.urgency = 'high' as urgent, r.title || '. ' || r.description as text
      ${from} ${cats}
      where ${live} and ${week(weekStart)} and r.status <> 'rejected'
      order by r.urgency desc, r.created_at desc limit 60`),
    // Agencies working in this region (Jakarta-wide ones, or inside it, or around it). Inactive
    // ones count too: "active" only decides who gets a brief of their own.
    rows<{ name: string; categories: string[] }>(sql`
      select a.name, array(select c.name from ${schema.agencyCategories} ac
          join ${schema.categories} c on c.id = ac.category_id
          where ac.agency_id = a.id order by c.name) as categories
      from ${schema.agencies} a
      where (${
        scope
          ? sql`a.region_code is null or a.region_code = ${scope}
              or ${scope} like a.region_code || '.%' or a.region_code like ${scope} || '.%'`
          : sql`true`
      })
      order by a.name limit 40`),
  ]);

  const total = facts.total || 1;
  const peak = [...timing].sort((a, b) => b.count - a.count)[0];
  const night = timing.filter((t) => t.hour >= 18 || t.hour < 6).reduce((s, t) => s + t.count, 0);
  const weekend = timing.filter((t) => t.dow === 0 || t.dow === 6).reduce((s, t) => s + t.count, 0);
  const before = new Set(
    topPhrases(
      earlier.map((t) => ({ text: t.text })),
      40,
    ).map((p) => p.phrase),
  );
  const emerging = topPhrases(
    recent.map((t) => ({ text: t.text })),
    15,
  )
    .map((p) => p.phrase)
    .filter((p) => !before.has(p))
    .slice(0, 6);
  const shown = signals.slice(0, 6);
  const score = alertness({
    urgentPending: review?.urgent ?? 0,
    waiting: review?.waiting ?? 0,
    late: review?.late ?? 0,
    spikes: signals.filter((x) => x.level === "lonjakan").length,
    rises: signals.filter((x) => x.level === "naik").length,
    total: facts.total,
    previousTotal: facts.previousTotal,
  });
  const short = (n: string) =>
    n.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ");
  // Weekly mean and spread over the 12 weeks before, counting empty weeks as zero.
  const usualOf = (list: { name: string; wk: number; count: number }[]) => (groupName: string) => {
    const counts = Array.from({ length: 12 }, (_, wk) =>
      list.filter((x) => x.name === groupName && x.wk === wk).reduce((n, x) => n + x.count, 0),
    );
    const mean = counts.reduce((a, b) => a + b, 0) / 12;
    const spread = Math.sqrt(counts.reduce((a, b) => a + (b - mean) ** 2, 0) / 12);
    return { usual: Math.round(mean * 10) / 10, spread: Math.round(spread * 10) / 10 };
  };
  const fieldUsual = usualOf(fieldWeeks);
  const regionUsual = usualOf(regionWeeks);
  const phrases = topPhrases(
    recent.map((t) => ({ text: t.text })),
    40,
  ).map((p) => p.phrase);

  return {
    ...facts,
    scope: name,
    week: { start: weekStart, end: addDays(weekStart, 6) },
    trend,
    perDay: perDay.map((d) => ({
      day: `${DAY_NAMES[new Date(`${d.day}T00:00:00Z`).getUTCDay()]} ${d.day}`,
      count: d.count,
    })),
    fields: fields.map((f) => ({ ...f, ...fieldUsual(f.name) })),
    regions: regions.map((r) => ({ ...r, ...regionUsual(r.name), name: short(r.name) })),
    timing: {
      peakDay: peak ? (DAY_NAMES[peak.dow] ?? null) : null,
      peakHour: peak?.hour ?? null,
      nightShare: Math.round((night / total) * 100),
      weekendShare: Math.round((weekend / total) * 100),
    },
    review: {
      waitingNow: review?.waiting ?? 0,
      lateNow: review?.late ?? 0,
      urgentWaitingNow: review?.urgent ?? 0,
      medianHours: review?.median == null ? null : Math.round(Number(review.median) * 10) / 10,
    },
    reporters: { active: people?.active ?? 0, new: people?.fresh ?? 0 },
    emergingKeywords: emerging,
    signals: shown.map((x) => ({
      district: x.districtName,
      field: x.fieldName,
      recent: x.recent,
      usual: Math.round(x.weeklyAverage * 10) / 10,
      level: x.level,
    })),
    alertness: { score: score.score, level: score.level },
    hotspots: hotspots.map(({ place, count, weeks, field, codes }) => ({
      place,
      count,
      weeks,
      field,
      codes,
    })),
    reports: weekReports.map((r) => {
      const words = keywordTokens(r.text).join(" ");
      return {
        code: r.code,
        day: DAY_NAMES[r.dow] ?? "",
        hour: r.hour,
        place: short(r.place),
        field: r.field,
        category: r.category,
        urgent: r.urgent,
        keywords: phrases.filter((p) => words.includes(p)).slice(0, 3),
      };
    }),
    previousWeek: previous
      ? {
          issues: previous.issues.map((i) => `${i.title}: ${i.evidence}`),
          actions: previous.actions.length
            ? previous.actions.map((x) => x.action)
            : previous.recommendations,
        }
      : null,
    agencies,
    baselineWeeks: 12,
  };
}
