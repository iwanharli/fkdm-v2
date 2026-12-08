// Pelapor home page. Own reports in detail; other people's reports only as counts for the area
// (no titles, names or places of others), so nothing private leaks between pelapor.
import { schema } from "@fkdm/db";
import type { MemberDashboard } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { activeAlertsFor } from "./area-alerts.ts";
import { rows } from "./sql.ts";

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

  // Officers' notes on accepted reports: shows the reporter their reports led somewhere.
  const followUps = await rows<{ code: string; title: string; note: string; at: string }>(sql`
    select distinct on (${R.id}) ${R.code} as code, ${R.title} as title, e.body as note, e.created_at as at
    from ${R} join ${schema.reportEvents} e on e.report_id = ${R.id}
    where ${mine} and ${R.status} = 'accepted' and e.type = 'status_changed'
      and e.to_status = 'accepted' and coalesce(e.body, '') <> ''
    order by ${R.id}, e.created_at desc`);
  followUps.sort((a, b) => +new Date(b.at) - +new Date(a.at));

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
    recent: recent.map((r) => ({ ...r, createdAt: new Date(r.createdAt) })),
    monthly,
    acceptedRate: decided ? Math.round(((counts?.accepted ?? 0) / decided) * 100) : null,
    alerts: await activeAlertsFor(regionCode),
    followUps: followUps.slice(0, 3).map((f) => ({ ...f, at: new Date(f.at) })),
    area: {
      name: areaName?.name ?? (area ? null : "DKI Jakarta"),
      week: week?.week ?? 0,
      lastWeek: week?.lastWeek ?? 0,
      topCategories,
      summary: summary ?? null,
    },
  };
}
