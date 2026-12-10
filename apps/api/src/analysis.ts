// Aggregates for the analysis page. Same scope and filters as the report list.
import { schema } from "@fkdm/db";
import {
  type AiSummariesInput,
  type Analysis,
  type analysisInput,
  regionWithin,
  topPhrases,
  type WeeklySummary,
  weeklyAnalysis,
  weeklyLevels,
  weeklySummary,
  type z,
} from "@fkdm/shared";
import { type SQL, sql } from "drizzle-orm";
import { reporterVisible, reportFilters } from "./reports.ts";
import { periodDays, rows, scopeLabel, TZ, trendPoints } from "./sql.ts";
import { summaryScope } from "./summary-scope.ts";

// Region codes by depth: 31 (province) > 31.71 (city) > 31.71.01 (district) > 31.71.01.1001.
const LEVELS = [
  { length: 5, level: "kota" },
  { length: 8, level: "kecamatan" },
  { length: 13, level: "kelurahan" },
] as const;

/**
 * CTEs after `base`: `b` = the base reports with their field (bidang), the child of the IA/LK
 * root for the current taxonomy, or the root itself for retired v1 categories.
 */
const withFields = (base: SQL) => sql`
  with recursive base as (${base}),
  tree as (
    select id, id as root_id, null::uuid as field_id, 1 as depth from ${schema.categories} where parent_id is null
    union all
    select c.id, t.root_id, case when t.depth = 1 then c.id else t.field_id end, t.depth + 1
    from ${schema.categories} c join tree t on c.parent_id = t.id
  ),
  field_of as (
    select t.id as category_id,
      case when root.code in ('IA', 'LK') then coalesce(t.field_id, t.id) else t.root_id end as field_id
    from tree t join ${schema.categories} root on root.id = t.root_id
  ),
  b as (
    select base.*, coalesce(f.code, '-') as field_code, coalesce(f.name, 'Tanpa kategori') as field_name,
      f.color as field_color
    from base
    left join field_of fo on fo.category_id = base.category_id
    left join ${schema.categories} f on f.id = fo.field_id
  )`;

/** Median hours from report to decision, over the decided reports of `b`. */
const MEDIAN_HOURS = sql`percentile_cont(0.5) within group (order by extract(epoch from reviewed_at - created_at) / 3600)
  filter (where reviewed_at is not null)`;
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function getAnalysis(
  access: { scopeCode: string | null; seesSensitive: boolean },
  input: z.output<typeof analysisInput>,
): Promise<Analysis> {
  const { scopeCode } = access;
  const region = regionWithin(input.regionCode, scopeCode);
  const issue = {
    regionCode: input.regionCode,
    categoryId: input.categoryId,
    urgency: input.urgency,
  };
  const status = input.status ? sql` and r.status = ${input.status}` : sql``;
  const where = sql`${reportFilters(
    { scopeCode },
    { days: input.days, from: input.from, to: input.to, ...issue },
  )}${status}`;
  const from = sql`from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code`;
  const base = sql`select r.* ${from} where ${where}`;

  // The equally long period just before (as on the dashboard), with the same issue filters.
  const days = periodDays(input);
  const window = input.from
    ? sql`r.created_at >= (${input.from}::date - ${days ?? 0}::int)::timestamp at time zone ${TZ}
        and r.created_at < (${input.from}::date)::timestamp at time zone ${TZ}`
    : sql`r.created_at >= now() - make_interval(days => ${(days ?? 0) * 2})
        and r.created_at < now() - make_interval(days => ${days ?? 0})`;
  const before = sql`select r.* ${from}
    where ${reportFilters({ scopeCode }, { days: null, ...issue })}${status} and ${window}`;

  const next = LEVELS.find((l) => l.length > (region?.length ?? 2)) ?? LEVELS[2];
  const len = sql`${next.length}::int`;
  const unit = sql.raw(`'${input.granularity}'`);
  // Older reports may only be placed at a higher level; they count as "-" (no detail).
  const regionOf = (col: SQL) =>
    sql`case when length(${col}) >= ${len} then left(${col}, ${len}) else '-' end`;

  const [
    points,
    [summary],
    reportType,
    [gender],
    subCategories,
    [ai],
    scope,
    texts,
    [kpis],
    previousRows,
    rhythm,
    fields,
    previousFields,
    fieldTrend,
    regions,
    previousRegions,
    matrix,
    topReporters,
  ] = await Promise.all([
    trendPoints(base, input.granularity, input),
    rows<{
      total: number;
      submitted: number;
      accepted: number;
      rejected: number;
      normal: number;
      high: number;
    }>(sql`
      with base as (${base})
      select count(*)::int as total,
        count(*) filter (where status = 'submitted')::int as submitted,
        count(*) filter (where status = 'accepted')::int as accepted,
        count(*) filter (where status = 'rejected')::int as rejected,
        count(*) filter (where urgency = 'normal')::int as normal,
        count(*) filter (where urgency = 'high')::int as high
      from base
    `),
    rows<{ code: string; name: string; count: number }>(sql`
      with recursive base as (${base}),
      tree as (
        select id, id as root_id from ${schema.categories} where parent_id is null
        union all select c.id, t.root_id from ${schema.categories} c join tree t on c.parent_id = t.id
      )
      select coalesce(root.code, '-') as code, coalesce(root.name, 'Tanpa kategori') as name, count(*)::int as count
      from base b left join tree t on t.id = b.category_id left join ${schema.categories} root on root.id = t.root_id
      group by root.code, root.name order by count desc
    `),
    rows<{ male: number; female: number; unknown: number }>(sql`
      with base as (${base})
      select count(*) filter (where p.gender = 'male')::int as male,
        count(*) filter (where p.gender = 'female')::int as female,
        count(*) filter (where p.gender is null)::int as unknown
      from base b left join ${schema.memberProfiles} p on p.user_id = b.reporter_id
    `),
    rows<{ code: string; name: string; color: string | null; count: number }>(sql`
      with base as (${base})
      select coalesce(c.code, '-') as code, coalesce(c.name, 'Tanpa kategori') as name, c.color, count(*)::int as count
      from base b left join ${schema.categories} c on c.id = b.category_id
      group by c.code, c.name, c.color order by count desc, name limit 10
    `),
    rows<SummaryRow>(sql`
      ${summarySelect} where status = 'ready' and summary is not null and region_code is not distinct from ${scopeCode}
      order by week_start desc limit 1
    `),
    scopeLabel(region ?? scopeCode),
    // Newest 500 reports are plenty for the phrase cloud (v1 used the same sample).
    rows<{ text: string; color: string | null }>(sql`
      with base as (${base})
      select b.title || ' ' || b.description as text, coalesce(c.color, p.color) as color
      from base b left join ${schema.categories} c on c.id = b.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      order by b.created_at desc limit 500
    `),
    rows<{ reporters: number; newReporters: number; medianHours: unknown }>(sql`
      with base as (${base})
      select count(distinct b.reporter_id)::int as reporters,
        -- A reporter is new when one of these reports is their first report ever.
        count(distinct b.reporter_id) filter (where not exists (
          select 1 from ${schema.reports} e
          where e.reporter_id = b.reporter_id and e.deleted_at is null and e.created_at < b.created_at
        ))::int as "newReporters",
        ${MEDIAN_HOURS} as "medianHours"
      from base b
    `),
    days
      ? rows<{
          total: number;
          accepted: number;
          rejected: number;
          high: number;
          reporters: number;
          medianHours: unknown;
        }>(sql`
          with base as (${before})
          select count(*)::int as total,
            count(*) filter (where status = 'accepted')::int as accepted,
            count(*) filter (where status = 'rejected')::int as rejected,
            count(*) filter (where urgency = 'high')::int as high,
            count(distinct reporter_id)::int as reporters,
            ${MEDIAN_HOURS} as "medianHours"
          from base`)
      : Promise.resolve([]),
    rows<{ dow: number; hour: number; count: number }>(sql`
      with base as (${base})
      select extract(isodow from occurred_at at time zone ${TZ})::int as dow,
        extract(hour from occurred_at at time zone ${TZ})::int as hour, count(*)::int as count
      from base group by 1, 2
    `),
    rows<{
      code: string;
      name: string;
      color: string | null;
      count: number;
      accepted: number;
      rejected: number;
      high: number;
      medianHours: unknown;
    }>(sql`
      ${withFields(base)}
      select field_code as code, field_name as name, field_color as color, count(*)::int as count,
        count(*) filter (where status = 'accepted')::int as accepted,
        count(*) filter (where status = 'rejected')::int as rejected,
        count(*) filter (where urgency = 'high')::int as high,
        ${MEDIAN_HOURS} as "medianHours"
      from b group by 1, 2, 3 order by count desc, name
    `),
    days
      ? rows<{ code: string; count: number }>(sql`
          ${withFields(before)}
          select field_code as code, count(*)::int as count from b group by 1`)
      : Promise.resolve([]),
    rows<{ start: string; code: string; count: number }>(sql`
      ${withFields(base)}
      select to_char(date_trunc(${unit}, created_at at time zone ${TZ}), 'YYYY-MM-DD') as start,
        field_code as code, count(*)::int as count
      from b group by 1, 2
    `),
    rows<{ code: string; name: string; count: number; high: number }>(sql`
      with base as (${base})
      select ${regionOf(sql`b.region_code`)} as code, coalesce(c.name, ${`Tanpa rincian ${next.level}`}) as name,
        count(*)::int as count, count(*) filter (where b.urgency = 'high')::int as high
      from base b left join ${schema.regions} c
        on c.code = left(b.region_code, ${len}) and length(b.region_code) >= ${len}
      group by 1, 2
    `),
    days
      ? rows<{ code: string; count: number }>(sql`
          with base as (${before})
          select ${regionOf(sql`region_code`)} as code, count(*)::int as count from base group by 1`)
      : Promise.resolve([]),
    rows<{ region: string; field: string; count: number }>(sql`
      ${withFields(base)}
      select ${regionOf(sql`region_code`)} as region, field_code as field, count(*)::int as count
      from b group by 1, 2
    `),
    // Who sent a sensitive report stays hidden from staff who may not see it.
    rows<{ code: string; name: string; count: number; accepted: number }>(sql`
      select u.code, u.name, count(*)::int as count,
        count(*) filter (where r.status = 'accepted')::int as accepted
      ${from} join ${schema.users} u on u.id = r.reporter_id
      where ${where} and ${reporterVisible(access)}
      group by u.id, u.code, u.name order by count desc, u.name limit 5
    `),
  ]);

  const s = summary ?? { total: 0, submitted: 0, accepted: 0, rejected: 0, normal: 0, high: 0 };
  const prev = previousRows[0];
  const prevField = new Map(previousFields.map((f) => [f.code, f.count]));
  const prevRegion = new Map(previousRegions.map((r) => [r.code, r.count]));
  return {
    scope,
    total: s.total,
    trend: { bucket: input.granularity, points },
    status: { submitted: s.submitted, accepted: s.accepted, rejected: s.rejected },
    urgency: { normal: s.normal, high: s.high },
    reportType,
    gender: gender ?? { male: 0, female: 0, unknown: 0 },
    subCategories,
    kpis: {
      reporters: kpis?.reporters ?? 0,
      newReporters: kpis?.newReporters ?? 0,
      medianHours: num(kpis?.medianHours),
    },
    previous: days
      ? {
          total: prev?.total ?? 0,
          accepted: prev?.accepted ?? 0,
          rejected: prev?.rejected ?? 0,
          high: prev?.high ?? 0,
          reporters: prev?.reporters ?? 0,
          medianHours: num(prev?.medianHours),
        }
      : null,
    rhythm,
    fields: fields.map((f) => ({
      ...f,
      medianHours: num(f.medianHours),
      previous: days ? (prevField.get(f.code) ?? 0) : null,
    })),
    fieldTrend,
    regions: {
      level: next.level,
      // Most reports first; the "no detail" row last.
      rows: regions
        .sort((x, y) => Number(x.code === "-") - Number(y.code === "-") || y.count - x.count)
        .map((r) => ({ ...r, previous: days ? (prevRegion.get(r.code) ?? 0) : null })),
    },
    matrix,
    topReporters,
    keywords: topPhrases(
      texts.map((t) => ({ text: t.text, tag: t.color })),
      40,
    ).map((p) => ({ phrase: p.phrase, count: p.count, color: p.tag })),
    aiSummary: ai ? toWeekly(ai) : null,
  };
}

type SummaryRow = {
  weekStart: string;
  weekEnd: string;
  summary: string;
  provider: string;
  generatedAt: string | null;
  facts: unknown;
  analysis: unknown;
};

const summarySelect = sql`select week_start::text as "weekStart", week_end::text as "weekEnd", summary, provider,
  generated_at as "generatedAt", facts, analysis from ${schema.aiSummaries}`;

// Facts migrated from v1 have another shape: they are shown without the numbers.
const factsSchema = weeklySummary.shape.facts;
// An analysis that no longer fits the schema (older format) is shown as the summary alone.
const analysisSchema = weeklyAnalysis;
const toWeekly = (r: SummaryRow): WeeklySummary => ({
  ...r,
  generatedAt: r.generatedAt ? new Date(r.generatedAt) : null,
  facts: factsSchema.safeParse(r.facts).data ?? null,
  analysis: r.analysis ? (analysisSchema.safeParse(r.analysis).data ?? null) : null,
});

const isLevel = (v: string | null): v is (typeof weeklyLevels)[number] =>
  (weeklyLevels as readonly (string | null)[]).includes(v);
// v1 facts have another shape: a number only when the field really is one.
const factNumber = (key: string) =>
  sql`(case when jsonb_typeof(facts->${key}) = 'number' then (facts->>${key})::numeric else 0 end)`;

/** Weekly summaries for the chosen region and period, newest first, with the filters applied. */
export async function listAiSummaries(own: string | null, input: AiSummariesInput) {
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? 12;
  const scopes = await rows<{ code: string | null }>(
    sql`select distinct region_code as code from ${schema.aiSummaries} where status = 'ready'`,
  );
  const scopeCode = summaryScope(
    scopes.map((r) => r.code),
    regionWithin(input.regionCode, own),
    own,
  );

  const period = [
    input.from
      ? sql`week_end >= ${input.from}::date`
      : input.days && !input.to
        ? sql`week_end >= (now() at time zone ${TZ})::date - ${input.days - 1}::int`
        : sql`true`,
    input.to ? sql`week_start <= ${input.to}::date` : sql`true`,
  ];
  const base = sql`where status = 'ready' and summary is not null
    and region_code is not distinct from ${scopeCode} and ${sql.join(period, sql` and `)}`;

  const pattern = input.q ? `%${input.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const conditions = [
    input.levels?.length
      ? sql`analysis->>'level' in (${sql.join(
          input.levels.map((l) => sql`${l}`),
          sql`, `,
        )})`
      : null,
    pattern ? sql`(summary ilike ${pattern} or analysis::text ilike ${pattern})` : null,
    input.urgent ? sql`${factNumber("urgent")} > 0` : null,
    input.rising ? sql`${factNumber("changePercent")} > 0` : null,
    input.aiOnly ? sql`provider <> 'template'` : null,
  ].filter((c): c is SQL => c !== null);
  // A week without an analysis gives NULL for the level test: it simply does not match.
  const match = conditions.length
    ? sql`coalesce(${sql.join(conditions, sql` and `)}, false)`
    : sql`true`;

  const [items, weeks, scope] = await Promise.all([
    rows<SummaryRow>(
      sql`${summarySelect} ${base} and ${match}
        order by week_start desc limit ${pageSize} offset ${(page - 1) * pageSize}`,
    ),
    rows<{
      weekStart: string;
      weekEnd: string;
      level: string | null;
      headline: string | null;
      total: number | null;
      match: boolean;
    }>(sql`select week_start::text as "weekStart", week_end::text as "weekEnd",
        analysis->>'level' as level, analysis->>'headline' as headline,
        case when jsonb_typeof(facts->'total') = 'number' then (facts->>'total')::int end as total,
        (${match}) as match
      from ${schema.aiSummaries} ${base} order by week_start`),
    scopeLabel(scopeCode),
  ]);

  const timeline = weeks.map((w) => ({ ...w, level: isLevel(w.level) ? w.level : null }));
  const matched = timeline.filter((w) => w.match);
  let busiest: { weekStart: string; weekEnd: string; total: number } | null = null;
  for (const w of matched)
    if (w.total !== null && w.total > 0 && (!busiest || w.total > busiest.total))
      busiest = { weekStart: w.weekStart, weekEnd: w.weekEnd, total: w.total };
  return {
    items: items.map(toWeekly),
    total: matched.length,
    page,
    pageSize,
    scope,
    timeline,
    stats: {
      reports: matched.reduce((n, w) => n + (w.total ?? 0), 0),
      alertWeeks: matched.filter((w) => w.level === "siaga" || w.level === "awas").length,
      busiest,
    },
  };
}
