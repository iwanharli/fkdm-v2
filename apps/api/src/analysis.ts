// Aggregates for the analysis page. Same scope and filters as the report list.
import { schema } from "@fkdm/db";
import type { Analysis, analysisInput, z } from "@fkdm/shared";
import { eq, type SQL, sql } from "drizzle-orm";
import { reportFilters } from "./admin-reports.ts";
import { db } from "./db.ts";

const TZ = "Asia/Jakarta";

async function rows<T>(query: SQL): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

export async function getAnalysis(
  scopeCode: string | null,
  input: z.output<typeof analysisInput>,
): Promise<Analysis> {
  const where = reportFilters({ scopeCode }, { days: input.days, regionCode: input.regionCode });
  const base = sql`select r.* from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code where ${where}`;

  const bucket = input.granularity;
  const unit = sql.raw(`'${bucket}'`);
  const step = sql.raw(`'1 ${bucket}'`);
  const local = (col: SQL) => sql`(${col} at time zone ${TZ})`;

  const [points, [summary], reportType, [gender], subCategories, districts, [ai]] =
    await Promise.all([
      rows<{ start: string; count: number }>(sql`
      with base as (${base}),
      bounds as (
        select
          date_trunc(${unit}, ${input.days ? sql`${local(sql`now()`)} - make_interval(days => ${input.days - 1})` : sql`coalesce((select min(${local(sql`created_at`)}) from base), ${local(sql`now()`)})`}) as first,
          date_trunc(${unit}, ${local(sql`now()`)}) as last
      ),
      counts as (select date_trunc(${unit}, ${local(sql`created_at`)}) as start, count(*)::int as count from base group by 1)
      select to_char(s.start, 'YYYY-MM-DD') as start, coalesce(c.count, 0)::int as count
      from bounds, generate_series(bounds.first, bounds.last, ${step}::interval) as s(start)
      left join counts c on c.start = s.start
      order by s.start
    `),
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
      rows<{ weekStart: string; weekEnd: string; summary: string; generatedAt: string | null }>(sql`
      select week_start::text as "weekStart", week_end::text as "weekEnd", summary, generated_at as "generatedAt"
      from ${schema.aiSummaries}
      where status = 'ready' and summary is not null and region_code is not distinct from ${scopeCode}
      order by week_start desc limit 1
    `),
    ]);

  let scopeName = "Seluruh Jakarta";
  const shownCode = input.regionCode ?? scopeCode;
  if (shownCode) {
    const [region] = await db
      .select({ name: schema.regions.name })
      .from(schema.regions)
      .where(eq(schema.regions.code, shownCode));
    scopeName = region?.name.replace("Kota Administrasi ", "") ?? shownCode;
  }

  const s = summary ?? { total: 0, submitted: 0, accepted: 0, rejected: 0, normal: 0, high: 0 };
  return {
    scope: { code: shownCode, name: scopeName },
    total: s.total,
    trend: { bucket, points },
    status: { submitted: s.submitted, accepted: s.accepted, rejected: s.rejected },
    urgency: { normal: s.normal, high: s.high },
    reportType,
    gender: gender ?? { male: 0, female: 0, unknown: 0 },
    subCategories,
    districts,
    aiSummary: ai ? { ...ai, generatedAt: ai.generatedAt ? new Date(ai.generatedAt) : null } : null,
  };
}
