// Aggregates for the admin dashboard. Every query is limited to the staff member's region
// (ltree subtree) and the selected period, so all numbers on the page agree.
import { schema } from "@fkdm/db";
import type { Dashboard, ReportSummary } from "@fkdm/shared";
import { eq, type SQL, sql } from "drizzle-orm";
import { db } from "./db.ts";

const TZ = "Asia/Jakarta";

type Bucket = Dashboard["trend"]["bucket"];

export function bucketFor(days: number | null): Bucket {
  if (days === null) return "month";
  if (days <= 31) return "day";
  if (days <= 180) return "week";
  return "month";
}

async function rows<T>(query: SQL): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

export async function getDashboard(
  scopeCode: string | null,
  days: number | null,
): Promise<Dashboard> {
  // Reports visible to this staff member in this period.
  const base = sql`
    select r.*, g.path
    from ${schema.reports} r
    join ${schema.regions} g on g.code = r.region_code
    where r.deleted_at is null
      ${scopeCode ? sql`and g.path <@ ${scopeCode}::ltree` : sql``}
      ${days ? sql`and r.created_at >= now() - make_interval(days => ${days})` : sql``}
  `;

  const [totals] = await rows<Dashboard["totals"]>(sql`
    with base as (${base})
    select
      count(*)::int as total,
      count(*) filter (where status = 'submitted')::int as submitted,
      count(*) filter (where status = 'accepted')::int as accepted,
      count(*) filter (where status = 'rejected')::int as rejected,
      count(*) filter (where status = 'submitted' and urgency = 'high')::int as "urgentPending"
    from base
  `);

  const bucket = bucketFor(days);
  const unit = sql.raw(`'${bucket}'`);
  const step = sql.raw(`'1 ${bucket}'`);
  const local = (col: SQL) => sql`(${col} at time zone ${TZ})`;
  const points = await rows<{ start: string; count: number }>(sql`
    with base as (${base}),
    bounds as (
      select
        date_trunc(${unit}, ${days ? sql`${local(sql`now()`)} - make_interval(days => ${days - 1})` : sql`coalesce((select min(${local(sql`created_at`)}) from base), ${local(sql`now()`)})`}) as first,
        date_trunc(${unit}, ${local(sql`now()`)}) as last
    ),
    counts as (
      select date_trunc(${unit}, ${local(sql`created_at`)}) as start, count(*)::int as count
      from base group by 1
    )
    select to_char(s.start, 'YYYY-MM-DD') as start, coalesce(c.count, 0)::int as count
    from bounds, generate_series(bounds.first, bounds.last, ${step}::interval) as s(start)
    left join counts c on c.start = s.start
    order by s.start
  `);

  // "Field" (bidang/seksi): the child of the root for the current taxonomy (IA, LK);
  // retired v1 categories are grouped by their root.
  const byField = await rows<Dashboard["byField"][number]>(sql`
    with recursive base as (${base}),
    tree as (
      select id, id as root_id, null::uuid as field_id, 1 as depth from ${schema.categories} where parent_id is null
      union all
      select c.id, t.root_id, case when t.depth = 1 then c.id else t.field_id end, t.depth + 1
      from ${schema.categories} c join tree t on c.parent_id = t.id
    ),
    grouped as (
      select
        case when root.code in ('IA', 'LK') then coalesce(t.field_id, t.id) else t.root_id end as group_id,
        count(*)::int as count
      from base b
      left join tree t on t.id = b.category_id
      left join ${schema.categories} root on root.id = t.root_id
      group by 1
    )
    select coalesce(c.code, '-') as code, coalesce(c.name, 'Tanpa kategori') as name, c.color, g.count
    from grouped g left join ${schema.categories} c on c.id = g.group_id
    order by g.count desc, name
  `);

  const byCity = await rows<Dashboard["byCity"][number]>(sql`
    with base as (${base})
    select city.code, replace(replace(city.name, 'Kota Administrasi ', ''), 'Kabupaten Administrasi ', 'Kab. ') as name, count(*)::int as count
    from base b join ${schema.regions} city on city.code = left(b.region_code, 5)
    group by city.code, city.name
    order by count desc, city.name
  `);

  const latest = await rows<ReportSummary>(sql`
    with base as (${base})
    select b.code, b.title, b.status, b.urgency,
      b.occurred_at as "occurredAt", b.created_at as "createdAt",
      c.name as "categoryName", g.name as "regionName", u.name as "reporterName"
    from base b
    join ${schema.regions} g on g.code = b.region_code
    join ${schema.users} u on u.id = b.reporter_id
    left join ${schema.categories} c on c.id = b.category_id
    order by b.created_at desc
    limit 8
  `);

  let scopeName = "Seluruh Jakarta";
  if (scopeCode) {
    const [region] = await db
      .select({ name: schema.regions.name })
      .from(schema.regions)
      .where(eq(schema.regions.code, scopeCode));
    scopeName = region?.name.replace("Kota Administrasi ", "") ?? scopeCode;
  }

  return {
    scope: { code: scopeCode, name: scopeName },
    totals: totals ?? { total: 0, submitted: 0, accepted: 0, rejected: 0, urgentPending: 0 },
    trend: { bucket, points },
    byField,
    byCity,
    latest: latest.map((r) => ({
      ...r,
      occurredAt: new Date(r.occurredAt),
      createdAt: new Date(r.createdAt),
    })),
  };
}
