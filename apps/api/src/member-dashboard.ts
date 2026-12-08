// Pelapor home page. Own reports in detail; other people's reports only as counts for the area
// (no titles, names or places of others), so nothing private leaks between pelapor.
import { schema } from "@fkdm/db";
import type { MemberDashboard } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { rows } from "./sql.ts";

const DAY = 86_400_000;

export async function memberDashboard(
  userId: string,
  regionCode: string | null,
): Promise<MemberDashboard> {
  // The area: a kelurahan pelapor looks at their kecamatan; coordinators at their own region.
  const area = regionCode ? (regionCode.length > 8 ? regionCode.slice(0, 8) : regionCode) : null;
  const R = schema.reports;
  const mine = sql`${R.reporterId} = ${userId} and ${R.deletedAt} is null`;

  const [counts] = await rows<MemberDashboard["counts"]>(sql`
    select count(*)::int as total,
      count(*) filter (where ${R.status} = 'submitted')::int as submitted,
      count(*) filter (where ${R.status} = 'accepted')::int as accepted,
      count(*) filter (where ${R.status} = 'rejected')::int as rejected,
      count(*) filter (where ${R.urgency} = 'high')::int as urgent,
      count(*) filter (where ${R.createdAt} >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')::int as "thisMonth"
    from ${R} where ${mine}`);

  // Passed as ISO text: raw SQL parameters do not take Date objects.
  const since = new Date(Date.now() - 14 * DAY).toISOString();
  const attention = await rows<{
    kind: string;
    code: string;
    title: string;
    text: string | null;
    at: string;
  }>(sql`
    (select ${R.status}::text as kind, ${R.code} as code, ${R.title} as title,
        (select e.body from ${schema.reportEvents} e where e.report_id = ${R.id} and e.type = 'status_changed'
          order by e.created_at desc limit 1) as text,
        ${R.reviewedAt} as at
      from ${R} where ${mine} and ${R.status} <> 'submitted' and ${R.reviewedAt} >= ${since})
    union all
    (select 'comment', r.code, r.title, e.body, e.created_at
      from ${schema.reportEvents} e join ${R} r on r.id = e.report_id
      where r.reporter_id = ${userId} and r.deleted_at is null and e.type = 'comment'
        and e.actor_id is distinct from ${userId} and e.created_at >= ${since})
    union all
    (select 'tagged', r.code, r.title, a.note, a.created_at
      from ${schema.reportAssignees} a join ${R} r on r.id = a.report_id
      where a.user_id = ${userId} and r.deleted_at is null and r.status = 'submitted')
    order by at desc limit 6`);

  const recent = await rows<MemberDashboard["recent"][number]>(sql`
    select ${R.code} as code, ${R.title} as title, ${R.status} as status, ${R.urgency} as urgency,
      ${R.createdAt} as "createdAt", c.name as "categoryName"
    from ${R} left join ${schema.categories} c on c.id = ${R.categoryId}
    where ${mine} order by ${R.createdAt} desc limit 20`);

  const monthly = await rows<{ month: string; count: number }>(sql`
    select to_char(m, 'YYYY-MM') as month,
      (select count(*)::int from ${R} where ${mine}
        and date_trunc('month', ${R.createdAt} at time zone 'Asia/Jakarta') = m) as count
    from generate_series(date_trunc('month', now() at time zone 'Asia/Jakarta') - interval '5 months',
      date_trunc('month', now() at time zone 'Asia/Jakarta'), interval '1 month') m
    order by m`);

  const decided = (counts?.accepted ?? 0) + (counts?.rejected ?? 0);

  // Area figures: counts only.
  const inArea = area ? sql`${R.regionCode} like ${`${area}%`}` : sql`true`;
  const [week] = await rows<{ week: number; lastWeek: number }>(sql`
    select count(*) filter (where ${R.createdAt} >= now() - interval '7 days')::int as week,
      count(*) filter (where ${R.createdAt} >= now() - interval '14 days' and ${R.createdAt} < now() - interval '7 days')::int as "lastWeek"
    from ${R} where ${R.deletedAt} is null and ${inArea} and ${R.createdAt} >= now() - interval '14 days'`);
  const topCategories = await rows<{ name: string; count: number }>(sql`
    select c.name, count(*)::int as count from ${R} join ${schema.categories} c on c.id = ${R.categoryId}
    where ${R.deletedAt} is null and ${inArea} and ${R.createdAt} >= now() - interval '30 days'
    group by c.name order by count desc limit 3`);
  const [areaName] = area
    ? await rows<{ name: string }>(sql`select name from ${schema.regions} where code = ${area}`)
    : [];
  const [regionName] = regionCode
    ? await rows<{ name: string }>(
        sql`select name from ${schema.regions} where code = ${regionCode}`,
      )
    : [];

  // Latest weekly AI summary of the closest region (own, then wider; Jakarta as a last resort).
  const [summary] = await rows<{ regionName: string; weekStart: string; text: string }>(sql`
    select coalesce(g.name, 'DKI Jakarta') as "regionName", s.week_start::text as "weekStart", s.summary as text
    from ${schema.aiSummaries} s left join ${schema.regions} g on g.code = s.region_code
    where s.summary is not null
      and (s.region_code is null or ${regionCode ?? ""} like s.region_code || '%')
    order by s.week_start desc, length(coalesce(s.region_code, '')) desc limit 1`);

  return {
    regionName: regionName?.name ?? null,
    counts: counts ?? { thisMonth: 0, submitted: 0, accepted: 0, rejected: 0, urgent: 0, total: 0 },
    attention: attention.map((a) => ({
      kind: a.kind as MemberDashboard["attention"][number]["kind"],
      code: a.code,
      title: a.title,
      text: a.text,
      at: new Date(a.at),
    })),
    recent: recent.map((r) => ({ ...r, createdAt: new Date(r.createdAt) })),
    monthly,
    acceptedRate: decided ? Math.round(((counts?.accepted ?? 0) / decided) * 100) : null,
    area: {
      name: areaName?.name ?? (area ? null : "DKI Jakarta"),
      week: week?.week ?? 0,
      lastWeek: week?.lastWeek ?? 0,
      topCategories,
      summary: summary ?? null,
    },
  };
}
