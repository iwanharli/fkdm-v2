// Weekly brief per agency (instansi): the reports in the categories it handles, inside its region,
// with recurring places, rises and urgent reports; the advice is written by AI when it is set up.
// Briefs are only stored for the panel. Nothing is sent to an agency.
import {
  AiError,
  aiKeyOf,
  deepseekChat,
  loadAiSettings,
  recordAiUsage,
  schema,
  spikeSignals,
} from "@fkdm/db";
import { type AgencyAdvice, type AgencyFacts, priceOf, redactText } from "@fkdm/shared";
import { type SQL, sql } from "drizzle-orm";
import { db } from "../db.ts";
import {
  AGENCY_SYSTEM_PROMPT,
  agencyPrompt,
  type BriefReport,
  parseAgencyAdvice,
} from "./agency-text.ts";
import { recurringHotspots } from "./hotspots.ts";
import { lastWeekStart } from "./weekly.ts";

const TZ = "Asia/Jakarta";
const rows = async <T>(q: SQL) => (await db.execute(q)) as unknown as T[];
const short = (n: string) =>
  n.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ");
const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

type AgencyRow = {
  id: string;
  name: string;
  regionCode: string | null;
  duties: string | null;
  categoryIds: string[];
};

/** The mapped categories with everything below them. */
async function expandCategories(ids: string[]) {
  if (!ids.length) return { all: [] as string[], fields: new Set<string>(), names: [] as string[] };
  const list = sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const found = await rows<{ id: string; field: string }>(sql`
    with recursive t as (
      select id from ${schema.categories} where id in (${list})
      union select c.id from ${schema.categories} c join t on c.parent_id = t.id
    )
    select c.id::text as id,
      (case when gp.id is not null then p.id else c.id end)::text as field
    from t join ${schema.categories} c on c.id = t.id
    left join ${schema.categories} p on p.id = c.parent_id
    left join ${schema.categories} gp on gp.id = p.parent_id`);
  const names = await rows<{ name: string }>(
    sql`select name from ${schema.categories} where id in (${list}) order by name`,
  );
  return {
    all: found.map((r) => r.id),
    fields: new Set(found.map((r) => r.field)),
    names: names.map((n) => n.name),
  };
}

async function buildAgencyFacts(agency: AgencyRow, weekStart: string) {
  const cats = await expandCategories(agency.categoryIds);
  const scope = agency.regionCode;
  const inScope = scope ? sql`g.path <@ ${scope}::ltree` : sql`true`;
  const inCats = cats.all.length
    ? sql`r.category_id in (${sql.join(
        cats.all.map((id) => sql`${id}::uuid`),
        sql`, `,
      )})`
    : sql`false`;
  const from = sql`from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code`;
  const live = sql`r.deleted_at is null and ${inScope} and ${inCats}`;
  const between = (start: string, days: number) =>
    sql`r.created_at >= (${start}::date)::timestamp at time zone ${TZ}
      and r.created_at < (${start}::date + ${days}::int)::timestamp at time zone ${TZ}`;
  const week = between(weekStart, 7);
  // Places are named one level below the agency's region: cities for Jakarta, and so on.
  const len = !scope ? 5 : scope.length < 8 ? 8 : 13;

  const [[totals], [prev], [base], categories, places, urgent, reports, hotspots, scopeRow] =
    await Promise.all([
      rows<{ total: number; urgent: number; waiting: number }>(sql`
        select count(*)::int as total, count(*) filter (where r.urgency = 'high')::int as urgent,
          count(*) filter (where r.status = 'submitted')::int as waiting
        ${from} where ${live} and ${week}`),
      rows<{ total: number }>(
        sql`select count(*)::int as total ${from} where ${live} and ${between(addDays(weekStart, -7), 7)}`,
      ),
      rows<{ total: number }>(
        sql`select count(*)::int as total ${from} where ${live} and ${between(addDays(weekStart, -56), 56)}`,
      ),
      rows<{ name: string; count: number }>(sql`
        select c.name, count(*)::int as count ${from}
        join ${schema.categories} c on c.id = r.category_id
        where ${live} and ${week} group by c.name order by count desc, c.name limit 5`),
      rows<{ name: string; count: number }>(sql`
        select a.name, count(*)::int as count ${from}
        join ${schema.regions} a on a.code = left(r.region_code, ${len}) and length(r.region_code) >= ${len}
        where ${live} and ${week} group by a.name order by count desc, a.name limit 5`),
      rows<{
        code: string;
        title: string;
        place: string | null;
        status: "submitted" | "accepted" | "rejected";
        createdAt: string;
      }>(sql`
        select r.code, r.title, g.name as place, r.status,
          (r.created_at at time zone ${TZ})::date::text as "createdAt"
        ${from} where ${live} and ${week} and r.urgency = 'high' and r.status <> 'rejected'
        order by r.created_at desc limit 8`),
      rows<{
        code: string;
        title: string;
        date: string;
        place: string | null;
        category: string | null;
        urgent: boolean;
      }>(sql`
        select r.code, r.title, (r.created_at at time zone ${TZ})::date::text as date,
          g.name as place, c.name as category, r.urgency = 'high' as urgent
        ${from} left join ${schema.categories} c on c.id = r.category_id
        where ${live} and ${week} and r.status <> 'rejected'
        order by r.urgency desc, r.created_at desc limit 40`),
      recurringHotspots(scope, weekStart, cats.all),
      scope
        ? rows<{ name: string }>(sql`select name from ${schema.regions} where code = ${scope}`)
        : Promise.resolve([{ name: "DKI Jakarta" }]),
    ]);

  // Early-warning rises are counted up to now, so they only describe the latest week.
  const spikes =
    weekStart === lastWeekStart()
      ? (await spikeSignals(db, scope))
          .filter((s) => cats.fields.has(s.fieldId))
          .slice(0, 5)
          .map((s) => ({
            district: s.districtName,
            field: s.fieldName,
            recent: s.recent,
            usual: Math.round(s.weeklyAverage * 10) / 10,
            level: s.level,
          }))
      : [];

  const facts: AgencyFacts = {
    scope: short(scopeRow[0]?.name ?? "DKI Jakarta"),
    categories: cats.names,
    total: totals?.total ?? 0,
    previousTotal: prev?.total ?? 0,
    average: Math.round(((base?.total ?? 0) / 8) * 10) / 10,
    urgent: totals?.urgent ?? 0,
    waiting: totals?.waiting ?? 0,
    topCategories: categories,
    topPlaces: places.map((p) => ({ name: short(p.name), count: p.count })),
    hotspots,
    spikes,
    urgentReports: urgent.map((u) => ({ ...u, place: u.place ?? "-" })),
  };
  return { facts, reports };
}

async function writeAdvice(
  agency: AgencyRow,
  weekStart: string,
  facts: AgencyFacts,
  reports: Awaited<ReturnType<typeof buildAgencyFacts>>["reports"],
  ai: Awaited<ReturnType<typeof loadAiSettings>>,
  apiKey: string,
): Promise<{ brief: AgencyAdvice | null; provider: string }> {
  const known = new Set([
    ...reports.map((r) => r.code),
    ...facts.urgentReports.map((r) => r.code),
    ...facts.hotspots.flatMap((h) => h.codes),
  ]);
  const list: BriefReport[] = reports.map((r) => ({
    code: r.code,
    date: r.date,
    place: r.place ?? "-",
    category: r.category ?? "Tanpa kategori",
    urgent: r.urgent,
    // Report text leaves the server only when a superadmin allowed it, and redacted.
    ...(ai.includeExcerpts ? { title: redactText(r.title, 120) } : {}),
  }));
  const usage = {
    purpose: "agency" as const,
    model: ai.agencyModel,
    prices: priceOf(ai.prices, ai.agencyModel),
    regionCode: agency.regionCode,
    weekStart,
  };
  const started = Date.now();
  const { text, tokens } = await deepseekChat({
    apiKey,
    model: ai.agencyModel,
    system: AGENCY_SYSTEM_PROMPT,
    user: agencyPrompt({
      agency,
      week: { start: weekStart, end: addDays(weekStart, 6) },
      facts,
      reports: list,
    }),
    json: true,
    maxTokens: 12000,
  }).catch(async (error: unknown) => {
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
    throw error;
  });
  const brief = parseAgencyAdvice(text, known);
  await recordAiUsage(db, {
    ...usage,
    tokens,
    durationMs: Date.now() - started,
    ok: !!brief,
    error: brief ? null : "Jawaban AI tidak sesuai format brief",
  });
  return { brief, provider: brief ? `deepseek:${ai.agencyModel}` : "template" };
}

/**
 * Writes one agency's brief for one week. An AI-written brief is kept unless `force`; a template
 * one is upgraded once AI is available.
 */
export async function briefAgency(agency: AgencyRow, weekStart: string, force = false) {
  const ai = await loadAiSettings(db);
  const apiKey = ai.enabled ? aiKeyOf(ai) : null;
  const [existing] = await rows<{ provider: string }>(sql`
    select provider from ${schema.agencyBriefs}
    where agency_id = ${agency.id} and week_start = ${weekStart}::date`);
  if (existing && !force && (existing.provider !== "template" || !apiKey))
    return { skipped: true as const };

  const { facts, reports } = await buildAgencyFacts(agency, weekStart);
  let brief: AgencyAdvice | null = null;
  let provider = "template";
  // AI only when there is something to advise on; a quiet week keeps the numbers alone.
  const notable =
    facts.hotspots.length > 0 ||
    facts.urgent > 0 ||
    facts.spikes.length > 0 ||
    facts.total >= ai.minReports;
  if (apiKey && facts.total > 0 && notable)
    try {
      ({ brief, provider } = await writeAdvice(agency, weekStart, facts, reports, ai, apiKey));
    } catch (error) {
      // The numbers are kept without advice; the next run (or Tulis ulang) tries again.
      console.error(
        `agency advice failed for ${agency.name} ${weekStart}:`,
        (error as Error).message,
      );
    }

  const values = {
    weekEnd: addDays(weekStart, 6),
    provider,
    facts,
    brief,
    generatedAt: new Date(),
  };
  await db
    .insert(schema.agencyBriefs)
    .values({ agencyId: agency.id, weekStart, ...values })
    .onConflictDoUpdate({
      target: [schema.agencyBriefs.agencyId, schema.agencyBriefs.weekStart],
      set: values,
    });
  return { skipped: false as const, provider };
}

/** Every active agency (or one) for the given weeks; returns how many briefs were written. */
export async function briefAgencies(
  weekStarts: string[],
  options: { agencyId?: string; force?: boolean } = {},
) {
  const agencies = await rows<AgencyRow>(sql`
    select a.id, a.name, a.region_code as "regionCode", a.duties,
      array(select category_id::text from ${schema.agencyCategories} c where c.agency_id = a.id) as "categoryIds"
    from ${schema.agencies} a
    where a.is_active ${options.agencyId ? sql`and a.id = ${options.agencyId}` : sql``}
    order by a.name`);
  let written = 0;
  for (const week of weekStarts)
    for (const agency of agencies) {
      try {
        const r = await briefAgency(agency, week, options.force);
        if (!r.skipped) {
          written += 1;
          console.log(`agency brief ${week} ${agency.name}: ${r.provider}`);
        }
      } catch (error) {
        // A failed AI call keeps the numbers; the next run tries the advice again.
        console.error(`agency brief failed for ${agency.name} ${week}:`, (error as Error).message);
      }
    }
  return written;
}
