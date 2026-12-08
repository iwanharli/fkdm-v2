// Aggregates for the analysis page. Same scope and filters as the report list.
import { schema } from "@fkdm/db";
import {
  type Analysis,
  type analysisInput,
  topPhrases,
  type WeeklySummary,
  weeklySummary,
  type z,
} from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { reportFilters } from "./reports.ts";
import { rows, scopeLabel, trendPoints } from "./sql.ts";

export async function getAnalysis(
  scopeCode: string | null,
  input: z.output<typeof analysisInput>,
): Promise<Analysis> {
  const where = reportFilters(
    { scopeCode },
    { days: input.days, from: input.from, to: input.to, regionCode: input.regionCode },
  );
  const base = sql`select r.* from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code where ${where}`;

  const [points, [summary], reportType, [gender], subCategories, districts, [ai], scope, texts] =
    await Promise.all([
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
      rows<{ code: string; name: string; count: number }>(sql`
      with base as (${base})
      select d.code, d.name, count(*)::int as count
      from base b join ${schema.regions} d on d.code = left(b.region_code, 8) and d.level = 3
      group by d.code, d.name order by count desc, d.name limit 10
    `),
      rows<SummaryRow>(sql`
      ${summarySelect} where status = 'ready' and summary is not null and region_code is not distinct from ${scopeCode}
      order by week_start desc limit 1
    `),
      scopeLabel(input.regionCode ?? scopeCode),
      // Newest 500 reports are plenty for the phrase cloud (v1 used the same sample).
      rows<{ text: string; color: string | null }>(sql`
      with base as (${base})
      select b.title || ' ' || b.description as text, coalesce(c.color, p.color) as color
      from base b left join ${schema.categories} c on c.id = b.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      order by b.created_at desc limit 500
    `),
    ]);

  const s = summary ?? { total: 0, submitted: 0, accepted: 0, rejected: 0, normal: 0, high: 0 };
  return {
    scope,
    total: s.total,
    trend: { bucket: input.granularity, points },
    status: { submitted: s.submitted, accepted: s.accepted, rejected: s.rejected },
    urgency: { normal: s.normal, high: s.high },
    reportType,
    gender: gender ?? { male: 0, female: 0, unknown: 0 },
    subCategories,
    districts,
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
};

const summarySelect = sql`select week_start::text as "weekStart", week_end::text as "weekEnd", summary, provider,
  generated_at as "generatedAt", facts from ${schema.aiSummaries}`;

// Facts migrated from v1 have another shape: they are shown without the numbers.
const factsSchema = weeklySummary.shape.facts;
const toWeekly = (r: SummaryRow): WeeklySummary => ({
  ...r,
  generatedAt: r.generatedAt ? new Date(r.generatedAt) : null,
  facts: factsSchema.safeParse(r.facts).data ?? null,
});

/** Weekly summaries of the caller's scope, newest first. */
export async function listAiSummaries(scopeCode: string | null, page: number, pageSize: number) {
  const where = sql`where status = 'ready' and summary is not null and region_code is not distinct from ${scopeCode}`;
  const [items, [count]] = await Promise.all([
    rows<SummaryRow>(
      sql`${summarySelect} ${where} order by week_start desc limit ${pageSize} offset ${(page - 1) * pageSize}`,
    ),
    rows<{ total: number }>(sql`select count(*)::int as total from ${schema.aiSummaries} ${where}`),
  ]);
  return { items: items.map(toWeekly), total: count?.total ?? 0, page, pageSize };
}
