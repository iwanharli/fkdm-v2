// Pelapor (volunteers) for staff: a ranking by their reports in the chosen region and period,
// and one volunteer's profile with all-time numbers. Staff only see volunteers of their region.
import { schema } from "@fkdm/db";
import {
  type MemberDetail,
  type MemberRow,
  type membersListInput,
  regionWithin,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { type SQL, sql } from "drizzle-orm";
import { reporterVisible, reportFilters } from "./reports.ts";
import { rows, TZ } from "./sql.ts";

type ListInput = z.output<typeof membersListInput>;

const inRegion = (alias: string, region: string | null) =>
  region ? sql`${sql.raw(alias)}.path <@ ${region}::ltree` : sql`true`;

/** Volunteers with their report counts; `reportWhere` decides which reports count. */
const ranked = (region: string | null, reportWhere: SQL, q?: string) => sql`
  m as (
    select u.id, u.code, u.name, u.status, mg.name as "regionName"
    from ${schema.users} u left join ${schema.regions} mg on mg.code = u.region_code
    where u.role = 'member' and u.deleted_at is null and ${inRegion("mg", region)}
      ${q ? sql`and (u.name ilike ${`%${q}%`} or u.code ilike ${`${q}%`})` : sql``}
  ),
  s as (
    select r.reporter_id as id, count(*)::int as reports,
      count(*) filter (where r.status = 'accepted')::int as accepted,
      count(*) filter (where r.status = 'rejected')::int as rejected,
      count(*) filter (where r.urgency = 'high')::int as urgent,
      max(r.created_at) as "lastReportAt"
    from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code
    where ${reportWhere}
    group by r.reporter_id
  ),
  j as (
    select m.*, coalesce(s.reports, 0) as reports, coalesce(s.accepted, 0) as accepted,
      coalesce(s.rejected, 0) as rejected, coalesce(s.urgent, 0) as urgent, s."lastReportAt",
      rank() over (order by coalesce(s.accepted, 0) desc, coalesce(s.reports, 0) desc)::int as rank
    from m left join s on s.id = m.id
  )`;

const ORDER: Record<ListInput["sort"], SQL> = {
  rank: sql`rank, lower(name)`,
  name: sql`lower(name)`,
  reports: sql`reports desc, lower(name)`,
  lastReport: sql`"lastReportAt" desc nulls last, lower(name)`,
};

export async function listMembers(scope: string | null, input: ListInput, seesSensitive = false) {
  const region = regionWithin(input.regionCode, scope);
  const access = { scopeCode: scope, seesSensitive };
  // Sensitive reports only count for those who may know who sent them.
  const reportWhere = sql`${reportFilters(access, {
    days: input.days,
    from: input.from,
    to: input.to,
    regionCode: region ?? undefined,
  })} and ${reporterVisible(access)}`;
  const cte = ranked(region, reportWhere, input.q);
  const [items, [totals]] = await Promise.all([
    rows<MemberRow & { totalRows: number }>(sql`
      with ${cte}
      select *, count(*) over ()::int as "totalRows" from j
      order by ${ORDER[input.sort]} limit ${input.pageSize} offset ${(input.page - 1) * input.pageSize}`),
    rows<{
      members: number;
      active: number;
      reports: number;
      accepted: number;
      rejected: number;
      urgent: number;
    }>(sql`
      with ${cte}
      select count(*)::int as members, count(*) filter (where reports > 0)::int as active,
        coalesce(sum(reports), 0)::int as reports, coalesce(sum(accepted), 0)::int as accepted,
        coalesce(sum(rejected), 0)::int as rejected, coalesce(sum(urgent), 0)::int as urgent
      from j`),
  ]);
  return {
    items: items.map(({ totalRows: _, ...r }) => ({
      ...r,
      lastReportAt: r.lastReportAt ? new Date(r.lastReportAt) : null,
    })),
    total: items[0]?.totalRows ?? 0,
    page: input.page,
    pageSize: input.pageSize,
    totals: totals ?? { members: 0, active: 0, reports: 0, accepted: 0, rejected: 0, urgent: 0 },
  };
}

export async function getMember(
  scope: string | null,
  code: string,
  seesSensitive = false,
): Promise<MemberDetail> {
  // A member's sensitive reports are left out for those who may not know who sent them.
  const shown = seesSensitive ? sql`true` : sql`not r.sensitive`;
  const [m] = await rows<{
    id: string;
    code: string;
    name: string;
    email: string;
    phone: string | null;
    status: MemberDetail["status"];
    gender: MemberDetail["gender"];
    regionCode: string | null;
    joinedAt: string;
    lastSignInAt: string | null;
  }>(sql`
    select u.id, u.code, u.name, u.email, u.phone, u.status, p.gender, u.region_code as "regionCode",
      u.created_at as "joinedAt",
      (select max(s.created_at) from ${schema.sessions} s where s.user_id = u.id) as "lastSignInAt"
    from ${schema.users} u
    left join ${schema.memberProfiles} p on p.user_id = u.id
    left join ${schema.regions} mg on mg.code = u.region_code
    where u.role = 'member' and u.deleted_at is null and lower(u.code) = lower(${code})
      and ${inRegion("mg", scope)}`);
  // Outside the staff member's region looks the same as missing.
  if (!m) throw new ORPCError("NOT_FOUND", { message: "Pelapor tidak ditemukan" });

  const [[stats], regionPath, monthly, fields, [place]] = await Promise.all([
    rows<MemberDetail["stats"]>(sql`
      select count(*)::int as reports,
        count(*) filter (where r.status = 'submitted')::int as submitted,
        count(*) filter (where r.status = 'accepted')::int as accepted,
        count(*) filter (where r.status = 'rejected')::int as rejected,
        count(*) filter (where r.urgency = 'high')::int as urgent,
        (select count(*)::int from ${schema.reportAssignees} a where a.user_id = ${m.id}) as tagged,
        min(r.created_at) as "firstReportAt", max(r.created_at) as "lastReportAt"
      from ${schema.reports} r where r.reporter_id = ${m.id} and r.deleted_at is null and ${shown}`),
    m.regionCode
      ? rows<MemberDetail["regionPath"][number]>(sql`
          select code, name, level from ${schema.regions}
          where ${m.regionCode}::ltree <@ path and level >= 2 order by level`)
      : Promise.resolve([]),
    rows<{ month: string; count: number }>(sql`
      select to_char(mo, 'YYYY-MM') as month, count(r.id)::int as count
      from generate_series(date_trunc('month', now() at time zone ${TZ}) - interval '11 months',
        date_trunc('month', now() at time zone ${TZ}), interval '1 month') mo
      left join ${schema.reports} r on r.reporter_id = ${m.id} and r.deleted_at is null and ${shown}
        and date_trunc('month', r.created_at at time zone ${TZ}) = mo
      group by mo order by mo`),
    rows<MemberDetail["fields"][number]>(sql`
      select coalesce(case when gp.id is not null then p.name end, c.name, 'Tanpa kategori') as name,
        coalesce(case when gp.id is not null then p.color end, c.color) as color, count(*)::int as count
      from ${schema.reports} r
      left join ${schema.categories} c on c.id = r.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      left join ${schema.categories} gp on gp.id = p.parent_id
      where r.reporter_id = ${m.id} and r.deleted_at is null and ${shown}
      group by 1, 2 order by count desc, name limit 6`),
    rows<{ rank: number; of: number; reports: number }>(sql`
      with ${ranked(scope, sql`r.deleted_at is null and ${inRegion("g", scope)} and ${shown}`)}
      select rank, reports, (select count(*)::int from j) as of from j where id = ${m.id}`),
  ]);

  const date = (v: unknown) => (v ? new Date(v as string) : null);
  const s = stats ?? {
    reports: 0,
    submitted: 0,
    accepted: 0,
    rejected: 0,
    urgent: 0,
    tagged: 0,
    firstReportAt: null,
    lastReportAt: null,
  };
  return {
    id: m.id,
    code: m.code,
    name: m.name,
    email: m.email,
    phone: m.phone,
    status: m.status,
    gender: m.gender,
    regionPath,
    joinedAt: new Date(m.joinedAt),
    lastSignInAt: date(m.lastSignInAt),
    stats: { ...s, firstReportAt: date(s.firstReportAt), lastReportAt: date(s.lastReportAt) },
    rank: place?.reports ? place.rank : null,
    rankOf: place?.of ?? 0,
    monthly,
    fields,
  };
}
