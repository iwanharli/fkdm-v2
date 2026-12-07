// Aggregates for the admin dashboard. Every query is limited to the staff member's region
// and the selected period, so all numbers on the page agree.
import { schema } from "@fkdm/db";
import type { Dashboard, ReportSummary } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { reportFilters } from "./reports.ts";
import { rows, scopeLabel, trendPoints } from "./sql.ts";

export function bucketFor(days: number | null): Dashboard["trend"]["bucket"] {
  if (days === null) return "month";
  if (days <= 31) return "day";
  if (days <= 180) return "week";
  return "month";
}

export async function getDashboard(
  scopeCode: string | null,
  days: number | null,
): Promise<Dashboard> {
  const where = reportFilters({ scopeCode }, { days });
  const base = sql`select r.* from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code where ${where}`;
  const bucket = bucketFor(days);

  const [[totals], points, byField, byCity, latest, scope] = await Promise.all([
    rows<Dashboard["totals"]>(sql`
      with base as (${base})
      select
        count(*)::int as total,
        count(*) filter (where status = 'submitted')::int as submitted,
        count(*) filter (where status = 'accepted')::int as accepted,
        count(*) filter (where status = 'rejected')::int as rejected,
        count(*) filter (where status = 'submitted' and urgency = 'high')::int as "urgentPending"
      from base
    `),
    trendPoints(base, bucket, days),
    // "Field" (bidang/seksi): the child of the root for the current taxonomy (IA, LK);
    // retired v1 categories are grouped by their root.
    rows<Dashboard["byField"][number]>(sql`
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
    `),
    rows<Dashboard["byCity"][number]>(sql`
      with base as (${base})
      select city.code, city.name, count(*)::int as count
      from base b join ${schema.regions} city on city.code = left(b.region_code, 5)
      group by city.code, city.name
      order by count desc, city.name
    `),
    rows<ReportSummary>(sql`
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
    `),
    scopeLabel(scopeCode),
  ]);

  return {
    scope,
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
