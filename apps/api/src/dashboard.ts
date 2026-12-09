// Aggregates for the admin dashboard. Every query is limited to the staff member's region
// and the selected period, so all numbers on the page agree.
import { schema } from "@fkdm/db";
import { type Dashboard, HIDDEN_REPORTER, type ReportSummary } from "@fkdm/shared";
import { type SQL, sql } from "drizzle-orm";
import { reportFilters } from "./reports.ts";
import { type Period, periodDays, rows, scopeLabel, TZ, trendPoints } from "./sql.ts";

export function bucketFor(days: number | null): Dashboard["trend"]["bucket"] {
  if (days === null) return "month";
  if (days <= 31) return "day";
  if (days <= 180) return "week";
  return "month";
}

const EMPTY_TOTALS: Dashboard["totals"] = {
  total: 0,
  submitted: 0,
  accepted: 0,
  rejected: 0,
  urgentPending: 0,
};

const totalsOf = (base: SQL) => sql`
  with base as (${base})
  select
    count(*)::int as total,
    count(*) filter (where status = 'submitted')::int as submitted,
    count(*) filter (where status = 'accepted')::int as accepted,
    count(*) filter (where status = 'rejected')::int as rejected,
    count(*) filter (where status = 'submitted' and urgency = 'high')::int as "urgentPending"
  from base
`;

export async function getDashboard(
  scopeCode: string | null,
  period: Period,
  regionCode?: string,
  /** May see who sent sensitive reports (superadmins, province admins). */
  seesSensitive = false,
  activityLimit = 6,
): Promise<Dashboard> {
  const see = seesSensitive ? sql`true` : sql`false`;
  // The access check keeps a chosen region inside the staff member's own scope.
  const where = reportFilters({ scopeCode }, { ...period, regionCode });
  const days = periodDays(period);
  const shown = regionCode ?? scopeCode;
  const base = sql`select r.* from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code where ${where}`;
  const bucket = bucketFor(days);

  // The equally long period just before, for the change shown on each KPI: the previous
  // `days` days, or the same number of days right before a custom range.
  const window = period.from
    ? sql`r.created_at >= (${period.from}::date - ${days ?? 0}::int)::timestamp at time zone ${TZ}
        and r.created_at < (${period.from}::date)::timestamp at time zone ${TZ}`
    : sql`r.created_at >= now() - make_interval(days => ${(days ?? 0) * 2})
        and r.created_at < now() - make_interval(days => ${days ?? 0})`;
  const before = sql`select r.* from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code
    where ${reportFilters({ scopeCode }, { days: null, regionCode })} and ${window}`;

  const [[totals], [previous], points, byField, latest, activity, scope] = await Promise.all([
    rows<Dashboard["totals"]>(totalsOf(base)),
    days ? rows<Dashboard["totals"]>(totalsOf(before)) : [null],
    trendPoints(base, bucket, period),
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
    rows<ReportSummary>(sql`
      with base as (${base})
      select b.code, b.title, b.status, b.urgency,
        b.occurred_at as "occurredAt", b.created_at as "createdAt",
        c.name as "categoryName", g.name as "regionName",
        case when ${see} or not b.sensitive then u.name else ${HIDDEN_REPORTER} end as "reporterName"
      from base b
      join ${schema.regions} g on g.code = b.region_code
      join ${schema.users} u on u.id = b.reporter_id
      left join ${schema.categories} c on c.id = b.category_id
      order by b.created_at desc
      limit 5
    `),
    rows<Dashboard["activity"][number]>(sql`
      with base as (${base})
      select e.id, e.type, e.to_status as "toStatus", b.code as "reportCode", b.title as "reportTitle",
        case when ${see} or not b.sensitive or e.actor_id <> b.reporter_id
          then u.name else ${HIDDEN_REPORTER} end as "actorName",
        e.created_at as "createdAt"
      from ${schema.reportEvents} e
      join base b on b.id = e.report_id
      left join ${schema.users} u on u.id = e.actor_id
      order by e.created_at desc
      limit ${activityLimit}::int
    `),
    scopeLabel(shown),
  ]);

  return {
    scope,
    totals: totals ?? EMPTY_TOTALS,
    previous: days ? (previous ?? EMPTY_TOTALS) : null,
    trend: { bucket, points },
    byField,
    latest: latest.map((r) => ({
      ...r,
      occurredAt: new Date(r.occurredAt),
      createdAt: new Date(r.createdAt),
    })),
    activity: activity.map((a) => ({ ...a, createdAt: new Date(a.createdAt) })),
  };
}
