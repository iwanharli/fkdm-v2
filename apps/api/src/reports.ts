// Reports: create, list, detail and review. Staff see their region; reporters see their own reports.
import { loadRules, schema } from "@fkdm/db";
import type {
  createReportInput,
  ReportDetail,
  ReportListItem,
  reportsListInput,
  reviewReportInput,
  z,
} from "@fkdm/shared";
import {
  HIDDEN_REPORTER,
  isCoordinator,
  isStaff,
  locationIssues,
  needsOnSite,
  reliability,
  seesSensitive,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { readExif, sha256 } from "./photos.ts";
import { notifyReportCreated, notifyReportReviewed, sendOutbox } from "./report-notify.ts";
import { rows, TZ } from "./sql.ts";
import { putReportFile, removeFiles, sniffType } from "./storage.ts";

type ListInput = z.output<typeof reportsListInput>;
type ReviewInput = z.output<typeof reviewReportInput>;
type CreateInput = z.output<typeof createReportInput>;

/** SQL condition: region path `g.path` lies inside the staff member's scope. */
const inScope = (scopeCode: string | null) =>
  scopeCode ? sql`g.path <@ ${scopeCode}::ltree` : sql`true`;

/**
 * Who is looking: staff (or a coordinator's region list) limited to a region, a reporter's own
 * reports, the reports a volunteer is tagged on, or one volunteer opening a single report.
 */
export type Access =
  | { scopeCode: string | null; seesSensitive?: boolean }
  | { reporterId: string }
  | { assigneeId: string }
  | { memberId: string; coordinatorRegion: string | null };

/** The signed-in user, as far as report rights go. */
export type Viewer = { id: string; role: string; regionCode?: string | null };

const isAssigneeOf = (userId: string) =>
  sql`exists (select 1 from ${schema.reportAssignees} a where a.report_id = r.id and a.user_id = ${userId})`;

/**
 * SQL (reports as `r`): may the caller see who sent this report? Always for ordinary reports;
 * for sensitive ones only the reporter, superadmins and province admins. Staff access that does
 * not say otherwise is treated as not allowed, so a forgotten call site hides rather than leaks.
 */
export function reporterVisible(access: Access): SQL {
  if ("reporterId" in access) return sql`true`;
  if ("memberId" in access) return sql`(not r.sensitive or r.reporter_id = ${access.memberId})`;
  if ("scopeCode" in access && access.seesSensitive) return sql`true`;
  return sql`not r.sensitive`;
}

/** Region a staff member may see: superadmins everything, others their own region (everything if unset). */
export const staffScope = (user: { role: string; regionCode?: string | null }): string | null =>
  user.role === "superadmin" ? null : (user.regionCode ?? null);

const accessCondition = (access: Access): SQL => {
  if ("reporterId" in access) return sql`r.reporter_id = ${access.reporterId}`;
  if ("assigneeId" in access) return isAssigneeOf(access.assigneeId);
  if ("memberId" in access)
    return sql`(r.reporter_id = ${access.memberId} or ${isAssigneeOf(access.memberId)}${
      access.coordinatorRegion ? sql` or g.path <@ ${access.coordinatorRegion}::ltree` : sql``
    })`;
  return inScope(access.scopeCode);
};

/** What a viewer may open: staff their region, volunteers their own, tagged and (coordinators) regional reports. */
export const viewerAccess = (viewer: Viewer): Access =>
  isStaff(viewer.role)
    ? { scopeCode: staffScope(viewer), seesSensitive: seesSensitive(viewer) }
    : {
        memberId: viewer.id,
        coordinatorRegion: isCoordinator(viewer) ? (viewer.regionCode ?? null) : null,
      };

type FilterInput = Partial<
  Pick<
    ListInput,
    | "q"
    | "urgency"
    | "regionCode"
    | "days"
    | "categoryId"
    | "from"
    | "to"
    | "dateField"
    | "waitingDays"
    | "reviewer"
    | "attachments"
    | "reporterId"
  >
>;

/**
 * Report filters shared by the list and the map: every filter except status
 * (the status chips show counts for each status under these filters).
 * Expects reports as `r` joined to their region as `g`.
 */
export function reportFilters(access: Access, input: FilterInput): SQL {
  const q = input.q?.trim();
  const filters: SQL[] = [sql`r.deleted_at is null`, accessCondition(access)];
  if (q) {
    filters.push(sql`(
      r.code ilike ${`${q}%`} or r.legacy_code ilike ${`${q}%`} or r.title ilike ${`%${q}%`}
      or r.search @@ websearch_to_tsquery('simple', ${q})
      or (${reporterVisible(access)} and exists (
        select 1 from ${schema.users} ru
        where ru.id = r.reporter_id and (ru.name ilike ${`%${q}%`} or ru.code ilike ${`${q}%`})
      ))
    )`);
  }
  if (input.urgency) filters.push(sql`r.urgency = ${input.urgency}`);
  if (input.regionCode) filters.push(sql`g.path <@ ${input.regionCode}::ltree`);
  const date = input.dateField === "occurred" ? sql`r.occurred_at` : sql`r.created_at`;
  if (input.from || input.to) {
    // Whole days in Jakarta time; `to` is inclusive.
    if (input.from)
      filters.push(sql`${date} >= (${input.from}::date)::timestamp at time zone ${TZ}`);
    if (input.to)
      filters.push(sql`${date} < (${input.to}::date + 1)::timestamp at time zone ${TZ}`);
  } else if (input.days) {
    filters.push(sql`${date} >= now() - make_interval(days => ${input.days})`);
  }
  if (input.waitingDays) {
    filters.push(
      sql`r.status = 'submitted' and r.created_at < now() - make_interval(days => ${input.waitingDays})`,
    );
  }
  // "me" is resolved to the caller's id by the router before it gets here.
  if (input.reviewer && input.reviewer !== "me")
    filters.push(sql`r.reviewed_by = ${input.reviewer}`);
  // Filtering by reporter must not reveal who sent a sensitive report.
  if (input.reporterId)
    filters.push(sql`r.reporter_id = ${input.reporterId} and ${reporterVisible(access)}`);
  if (input.attachments) {
    const has = sql`exists (select 1 from ${schema.reportAttachments} a where a.report_id = r.id)`;
    filters.push(input.attachments === "with" ? has : sql`not ${has}`);
  }
  if (input.categoryId) {
    filters.push(sql`r.category_id in (
      with recursive d as (
        select id from ${schema.categories} where id = ${input.categoryId}
        union all select c.id from ${schema.categories} c join d on c.parent_id = d.id
      ) select id from d
    )`);
  }
  return sql.join(filters, sql` and `);
}

/** Volunteers with reports the caller can see, matching a name or member ID; most reports first. */
export async function searchReporters(access: Access, q: string) {
  return rows<{ id: string; name: string; code: string; reports: number }>(sql`
    select u.id, u.name, u.code, count(*)::int as reports
    from ${schema.reports} r
    join ${schema.regions} g on g.code = r.region_code
    join ${schema.users} u on u.id = r.reporter_id
    where r.deleted_at is null and ${accessCondition(access)}
      and (${q} = '' or u.name ilike ${`%${q}%`} or u.code ilike ${`${q}%`})
    group by u.id, u.name, u.code
    order by reports desc, u.name
    limit 8
  `);
}

/** Staff who reviewed reports the caller can see, by name. */
export async function listReviewers(access: Access) {
  return rows<{ id: string; name: string }>(sql`
    select distinct u.id, u.name
    from ${schema.reports} r
    join ${schema.regions} g on g.code = r.region_code
    join ${schema.users} u on u.id = r.reviewed_by
    where r.deleted_at is null and ${accessCondition(access)}
    order by u.name
  `);
}

const REPORT_SORT: Record<ListInput["sort"], SQL> = {
  createdAt: sql`r.created_at`,
  title: sql`lower(r.title)`,
  // Sorted by what the table shows: "Kec. <district>", else the shortened region name.
  region: sql`lower(coalesce('Kec. ' || d.name,
    replace(replace(g.name, 'Kota Administrasi ', ''), 'Kabupaten Administrasi ', 'Kab. ')))`,
  reporter: sql`lower(u.name)`,
  // Workflow order: waiting, accepted, rejected.
  status: sql`case r.status when 'submitted' then 2 when 'accepted' then 1 else 0 end`,
  urgency: sql`(r.urgency = 'high')`,
};

export async function listReports(access: Access, input: ListInput) {
  const where = reportFilters(access, input);
  const byStatus = input.status ? sql` and r.status = ${input.status}` : sql``;
  const withStatus = sql`${where}${byStatus}`;
  // The urgent count ignores the urgency filter itself, so the toggle always shows how many there are.
  const anyUrgency = sql`${reportFilters(access, { ...input, urgency: undefined })}${byStatus}`;

  // Newest first breaks ties, so equal values keep a stable, useful order.
  const visible = reporterVisible(access);
  const dir = sql.raw(input.desc ? "desc" : "asc");
  // Sorting by reporter must not place a hidden reporter by their real name.
  const sortKey =
    input.sort === "reporter"
      ? sql`lower(case when ${visible} then u.name end)`
      : REPORT_SORT[input.sort];
  const order = sql`${sortKey} ${dir} nulls last, r.created_at desc, r.id`;

  const from = sql`from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code`;
  const offset = (input.page - 1) * input.pageSize;

  const [items, [counts], [urgent]] = await Promise.all([
    rows<ReportListItem & { total: number }>(sql`
      select r.code, r.title, r.status, r.urgency,
        r.occurred_at as "occurredAt", r.created_at as "createdAt",
        c.name as "categoryName", g.name as "regionName",
        case when ${visible} then u.name else ${HIDDEN_REPORTER} end as "reporterName",
        case when ${visible} then u.id end as "reporterId",
        case when ${visible} then u.image end as "reporterImage", r.sensitive,
        (select count(*)::int from ${schema.reportAttachments} a where a.report_id = r.id) as attachments,
        d.name as "districtName", city.name as "cityName",
        -- Field (bidang) = the category's ancestor just below the root; a root counts as itself.
        case when gp.id is not null then p.code else c.code end as "categoryField",
        coalesce(c.color, p.color, gp.color) as "categoryColor",
        (select a.id from ${schema.reportAttachments} a
          where a.report_id = r.id and a.mime_type like 'image/%' order by a.created_at, a.id limit 1) as "coverId",
        left(regexp_replace(r.description, '[[:space:]]+', ' ', 'g'), 160) as excerpt,
        (select count(*)::int from ${schema.reportEvents} e where e.report_id = r.id and e.type = 'comment') as comments,
        count(*) over ()::int as total
      ${from}
      join ${schema.users} u on u.id = r.reporter_id
      left join ${schema.regions} d on d.code = left(r.region_code, 8) and length(r.region_code) >= 8
      left join ${schema.regions} city on city.code = left(r.region_code, 5) and length(r.region_code) >= 5
      left join ${schema.categories} c on c.id = r.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      left join ${schema.categories} gp on gp.id = p.parent_id
      where ${withStatus}
      order by ${order}
      limit ${input.pageSize} offset ${offset}
    `),
    rows<ReportsCounts>(sql`
      select
        count(*) filter (where r.status = 'submitted')::int as submitted,
        count(*) filter (where r.status = 'accepted')::int as accepted,
        count(*) filter (where r.status = 'rejected')::int as rejected
      ${from} where ${where}
    `),
    rows<{ urgent: number }>(sql`
      select count(*)::int as urgent ${from} where ${anyUrgency} and r.urgency = 'high'
    `),
  ]);

  return {
    items: items.map(({ total: _, ...r }) => ({
      ...r,
      occurredAt: new Date(r.occurredAt),
      createdAt: new Date(r.createdAt),
    })),
    total: items[0]?.total ?? (offset === 0 ? 0 : await countOnly(from, withStatus)),
    page: input.page,
    pageSize: input.pageSize,
    statusCounts: {
      ...(counts ?? { submitted: 0, accepted: 0, rejected: 0 }),
      urgent: urgent?.urgent ?? 0,
    },
  };
}

type ReportsCounts = { submitted: number; accepted: number; rejected: number };

/** Total when the requested page is past the end (the window count needs at least one row). */
async function countOnly(from: SQL, where: SQL) {
  const [row] = await rows<{ total: number }>(
    sql`select count(*)::int as total ${from} where ${where}`,
  );
  return row?.total ?? 0;
}

/** The report if the viewer may see it (otherwise not found), with what they may do there. */
export async function findInScope(code: string, access: Access) {
  const coordinatorRegion = "memberId" in access ? access.coordinatorRegion : null;
  const viewerId = "memberId" in access ? access.memberId : null;
  const [found] = await rows<{
    id: string;
    status: ReportDetail["status"];
    code: string;
    title: string;
    reporterId: string;
    regionCode: string;
    reviewedBy: string | null;
    isAssignee: boolean;
    inCoordinatorRegion: boolean;
  }>(sql`
    select r.id, r.status, r.code, r.title, r.reporter_id as "reporterId", r.region_code as "regionCode",
      r.reviewed_by as "reviewedBy",
      ${viewerId ? isAssigneeOf(viewerId) : sql`false`} as "isAssignee",
      ${coordinatorRegion ? sql`g.path <@ ${coordinatorRegion}::ltree` : sql`false`} as "inCoordinatorRegion"
    from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code
    where r.deleted_at is null and (r.code = ${code} or r.legacy_code = ${code}) and ${accessCondition(access)}
  `);
  // Out-of-scope reports look exactly like missing ones.
  if (!found) throw new ORPCError("NOT_FOUND", { message: "Laporan tidak ditemukan" });
  return found;
}

/**
 * The review queue: reports waiting in the caller's scope, urgent and ordinary apart, oldest
 * first (the ones closest to or past their deadline on top), and how many are already late.
 */
export async function reviewQueue(access: Access) {
  const waiting = {
    status: "submitted" as const,
    sort: "createdAt" as const,
    desc: false,
    page: 1,
    pageSize: 50,
    days: null,
    dateField: "created" as const,
  };
  const { sla } = await loadRules(db);
  const [urgent, normal, [late]] = await Promise.all([
    listReports(access, { ...waiting, urgency: "high" }),
    listReports(access, { ...waiting, urgency: "normal" }),
    rows<{ late: number }>(sql`
      select count(*)::int as late
      from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code
      where ${reportFilters(access, {})} and r.status = 'submitted'
        and r.created_at < now() - make_interval(hours => case when r.urgency = 'high'
          then ${sla.high}::int else ${sla.normal}::int end)`),
  ]);
  return {
    urgent: urgent.items,
    normal: normal.items,
    counts: { urgent: urgent.total, normal: normal.total, late: late?.late ?? 0 },
  };
}

/**
 * The reporter's record for the officer deciding on `code`: their other reports and how they
 * were decided. Null for pemantau and when the caller may not know who sent it (sensitive).
 */
export async function reporterRecord(code: string, access: Access, role: string) {
  if (role === "viewer") return null;
  const target = await findInScope(code, access);
  const [row] = await rows<{
    visible: boolean;
    memberCode: string;
    total: number;
    accepted: number;
    rejected: number;
    waiting: number;
    duplicates: number;
    urgent: number;
    firstAt: string | null;
  }>(sql`
    select ${reporterVisible(access)} as visible, u.code as "memberCode",
      count(o.id)::int as total,
      count(o.id) filter (where o.status = 'accepted')::int as accepted,
      count(o.id) filter (where o.status = 'rejected')::int as rejected,
      count(o.id) filter (where o.status = 'submitted')::int as waiting,
      count(o.id) filter (where o.status = 'rejected' and exists (
        select 1 from ${schema.reportEvents} e
        where e.report_id = o.id and e.type = 'status_changed' and e.body like 'Sama dengan laporan%'
      ))::int as duplicates,
      count(o.id) filter (where o.urgency = 'high')::int as urgent,
      min(o.created_at) as "firstAt"
    from ${schema.reports} r
    join ${schema.users} u on u.id = r.reporter_id
    left join ${schema.reports} o on o.reporter_id = r.reporter_id and o.id <> r.id and o.deleted_at is null
    where r.id = ${target.id}
    group by r.id, r.sensitive, r.reporter_id, u.code`);
  if (!row?.visible) return null;
  const { visible: _, firstAt, ...counts } = row;
  return {
    ...counts,
    firstAt: firstAt ? new Date(firstAt) : null,
    level: reliability(counts.accepted, counts.rejected),
  };
}

/** How far apart (and how close in time) two reports may be to look like one incident. */
/** Two reports are about the same incident when this close, same category, similar words. */
const SIMILAR_RADIUS_M = 300;
/** pg_trgm likeness (0–1) of title or text for the same incident reported by someone else. */
const SIMILAR_TEXT = 0.35;
// Tuned on 600 recent reports (Dec 2026): 64 pairs instead of 2 410 with the old rule
// (same field within 500 m), most of them real duplicates.
const SIMILAR_WITHIN_HOURS = 48;

/**
 * Reports that may describe the same incident as `code`: the same reporter sending the same
 * title or description again, or another report of the same field (or category) within
 * SIMILAR_RADIUS_M, both within SIMILAR_WITHIN_HOURS. Staff scope applies; hidden reporters stay
 * hidden. "Same reporter" is only told to those who may know who sent it.
 */
/**
 * Recent reports of the same kind (same category or a sibling) within SIMILAR_RADIUS_M of a
 * point, for the pelapor writing a new one. Only kind, status, time and distance leave the
 * server; rejected reports are left out.
 */
export async function nearbyReports(
  input: { categoryId: string; lat: number; lng: number },
  reporterId: string,
) {
  const point = sql`ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography`;
  const found = await rows<{
    categoryName: string | null;
    status: ReportListItem["status"];
    createdAt: string;
    distanceM: number;
    mine: boolean;
  }>(sql`
    with t as (select id, parent_id from ${schema.categories} where id = ${input.categoryId})
    select c.name as "categoryName", r.status, r.created_at as "createdAt",
      ST_Distance(r.location::geography, ${point}) as "distanceM",
      (r.reporter_id = ${reporterId}) as mine
    from ${schema.reports} r
    join ${schema.categories} c on c.id = r.category_id
    cross join t
    where r.deleted_at is null and r.status <> 'rejected'
      and r.created_at > now() - make_interval(hours => ${SIMILAR_WITHIN_HOURS})
      and (r.category_id = t.id or c.parent_id = t.parent_id)
      and ST_DWithin(r.location::geography, ${point}, ${SIMILAR_RADIUS_M})
    order by "distanceM"
    limit 5`);
  return found.map((r) => ({
    ...r,
    createdAt: new Date(r.createdAt),
    distanceM: Number(r.distanceM),
  }));
}

export async function similarReports(code: string, access: Access) {
  const target = await findInScope(code, access);
  const visible = reporterVisible(access);
  // Text likeness with pg_trgm (0–1): judul with judul, uraian with uraian.
  const found = await rows<{
    code: string;
    title: string;
    status: ReportListItem["status"];
    createdAt: string;
    reporterName: string;
    sameReporter: boolean;
    distanceM: number | null;
    titleSimilarity: number;
    textSimilarity: number;
    sameCategory: boolean;
  }>(sql`
    with t as (
      select r.id, r.reporter_id, r.title, r.description, r.location, r.created_at, r.category_id
      from ${schema.reports} r
      where r.id = ${target.id}
    ), c as (
      select r.*, ${visible} as visible,
        similarity(lower(r.title), lower(t.title)) as title_sim,
        similarity(lower(r.description), lower(t.description)) as text_sim,
        ST_Distance(r.location::geography, t.location::geography) as distance_m,
        (r.category_id is not distinct from t.category_id) as same_category,
        (r.reporter_id = t.reporter_id) as same_reporter
      from ${schema.reports} r
      join ${schema.regions} g on g.code = r.region_code
      cross join t
      where ${reportFilters(access, {})} and r.id <> t.id
        and abs(extract(epoch from r.created_at - t.created_at)) < ${SIMILAR_WITHIN_HOURS * 3600}::int
    )
    select c.code, c.title, c.status, c.created_at as "createdAt",
      case when c.visible then u.name else ${HIDDEN_REPORTER} end as "reporterName",
      (c.visible and c.same_reporter) as "sameReporter",
      c.distance_m as "distanceM",
      round(c.title_sim::numeric, 2)::float as "titleSimilarity",
      round(c.text_sim::numeric, 2)::float as "textSimilarity",
      c.same_category as "sameCategory"
    from c join ${schema.users} u on u.id = c.reporter_id
    where
      -- Sent twice: the same text, or a similar title and text from about the same place
      -- (routine reports with one title from different places are not duplicates).
      (c.same_reporter and (c.text_sim >= 0.9
        or (c.title_sim >= 0.6 and c.text_sim >= 0.5 and coalesce(c.distance_m, 0) <= 500)))
      -- The same incident from someone else: close by, same category, and similar words.
      or (not c.same_reporter and c.same_category and c.distance_m <= ${SIMILAR_RADIUS_M}
        and greatest(c.title_sim, c.text_sim) >= ${SIMILAR_TEXT})
    order by greatest(c.title_sim, c.text_sim) + case when c.same_reporter then 0.2 else 0 end desc,
      c.distance_m nulls last, c.created_at
    limit 5`);
  return found.map((r) => ({
    ...r,
    createdAt: new Date(r.createdAt),
    distanceM: r.distanceM === null ? null : Number(r.distanceM),
  }));
}

/** A report the viewer may open, with their rights on it. */
export async function reportFor(code: string, viewer: Viewer) {
  const report = await findInScope(code, viewerAccess(viewer));
  const staff = isStaff(viewer.role);
  // Viewers only read. Pelapor who can open a report (reporter, tagged, or one above kelurahan
  // level looking at their region) may discuss it. Tagging pelapor for follow-up is the
  // officers' job (admin, superadmin), not other pelapor's (decision Dec 2026).
  const acts = staff ? viewer.role !== "viewer" : true;
  return {
    ...report,
    canReview: staff && acts,
    canComment: acts,
    canAssign: staff && acts,
  };
}

export async function getReport(code: string, viewer: Viewer): Promise<ReportDetail> {
  const rights = await reportFor(code, viewer);
  const { id } = rights;
  // Volunteers see "Petugas FKDM" for staff, and other volunteers' contact details stay hidden.
  const forMember = !isStaff(viewer.role);

  const [r] = await rows<Record<string, unknown>>(sql`
    select r.code, r.legacy_code as "legacyCode", r.title, r.description, r.status, r.urgency,
      r.occurred_at as "occurredAt", r.created_at as "createdAt", r.location_text as "locationText", r.location_quality as "locationQuality",
      ST_Y(r.location) as lat, ST_X(r.location) as lng,
      ST_Y(r.reporter_location) as "rLat", ST_X(r.reporter_location) as "rLng",
      r.reporter_location_accuracy as accuracy, r.reporter_located_at as "locatedAt",
      ST_Distance(r.location::geography, r.reporter_location::geography) as "distanceM",
      r.suggested_action as "suggestedAction", r.stakeholder, r.custom_category as "customCategory",
      r.region_code as "regionCode", r.category_id as "categoryId",
      r.sensitive, ${reporterVisible(viewerAccess(viewer))} as "reporterVisible", r.reporter_id as "reporterId",
      u.name as "reporterName", u.code as "reporterCode", u.email as "reporterEmail", u.phone as "reporterPhone", u.image as "reporterImage",
      rv.name as "reviewerName", r.reviewed_at as "reviewedAt"
    from ${schema.reports} r
    join ${schema.users} u on u.id = r.reporter_id
    left join ${schema.users} rv on rv.id = r.reviewed_by
    where r.id = ${id}
  `);
  if (!r) throw new ORPCError("NOT_FOUND", { message: "Laporan tidak ditemukan" });

  const [categoryPath, regionPath, attachments, events, assignees] = await Promise.all([
    r.categoryId
      ? rows<ReportDetail["categoryPath"][number] & { depth: number }>(sql`
          with recursive up as (
            select id, parent_id, code, name, color, 0 as depth from ${schema.categories} where id = ${r.categoryId}
            union all select c.id, c.parent_id, c.code, c.name, c.color, up.depth + 1
            from ${schema.categories} c join up on c.id = up.parent_id
          ) select code, name, color, depth from up order by depth desc
        `)
      : Promise.resolve([]),
    rows<ReportDetail["regionPath"][number]>(sql`
      select code, name, level from ${schema.regions}
      where ${r.regionCode as string}::ltree <@ path and level >= 2
      order by level
    `),
    db
      .select({
        id: schema.reportAttachments.id,
        name: schema.reportAttachments.originalName,
        mimeType: schema.reportAttachments.mimeType,
        sizeBytes: schema.reportAttachments.sizeBytes,
        exif: schema.reportAttachments.exif,
      })
      .from(schema.reportAttachments)
      .where(eq(schema.reportAttachments.reportId, id))
      .orderBy(schema.reportAttachments.createdAt),
    rows<ReportDetail["events"][number] & { actorId: string | null }>(sql`
      select e.id, e.type, e.from_status as "fromStatus", e.to_status as "toStatus", e.body,
        u.name as "actorName", u.role as "actorRole", u.image as "actorImage", e.actor_id as "actorId", e.created_at as "createdAt"
      from ${schema.reportEvents} e left join ${schema.users} u on u.id = e.actor_id
      where e.report_id = ${id} order by e.created_at, e.id
    `),
    rows<ReportDetail["assignees"][number]>(sql`
      select u.id, u.name, u.code, g.name as "regionName", a.created_at as "assignedAt"
      from ${schema.reportAssignees} a join ${schema.users} u on u.id = a.user_id
      left join ${schema.regions} g on g.code = u.region_code
      where a.report_id = ${id} order by a.created_at
    `),
  ]);
  const STAFF_NAME = "Petugas FKDM";
  const ownReport = rights.reporterId === viewer.id;

  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  const date = (v: unknown) => (v ? new Date(v as string) : null);
  const lat = num(r.lat);
  const rLat = num(r.rLat);

  return {
    code: r.code as string,
    legacyCode: (r.legacyCode as string | null) ?? null,
    title: r.title as string,
    description: r.description as string,
    status: r.status as ReportDetail["status"],
    urgency: r.urgency as ReportDetail["urgency"],
    occurredAt: new Date(r.occurredAt as string),
    createdAt: new Date(r.createdAt as string),
    locationText: r.locationText as string,
    locationQuality: (r.locationQuality ?? null) as ReportDetail["locationQuality"],
    location: lat === null ? null : { lat, lng: Number(r.lng) },
    reporterLocation:
      rLat === null
        ? null
        : {
            lat: rLat,
            lng: Number(r.rLng),
            accuracy: num(r.accuracy),
            capturedAt: date(r.locatedAt),
          },
    distanceM: num(r.distanceM),
    suggestedAction: (r.suggestedAction as string | null) ?? null,
    stakeholder: (r.stakeholder as string | null) ?? null,
    customCategory: (r.customCategory as string | null) ?? null,
    categoryPath: categoryPath.map(({ code, name, color }) => ({ code, name, color })),
    regionPath,
    sensitive: Boolean(r.sensitive),
    reporter: !r.reporterVisible
      ? { name: HIDDEN_REPORTER, code: "", email: "", phone: null, image: null }
      : {
          name: r.reporterName as string,
          code: r.reporterCode as string,
          email: forMember && !ownReport ? "" : (r.reporterEmail as string),
          phone: forMember && !ownReport ? null : ((r.reporterPhone as string | null) ?? null),
          image: (r.reporterImage as string | null) ?? null,
        },
    reviewer: r.reviewerName
      ? {
          name: forMember ? STAFF_NAME : (r.reviewerName as string),
          reviewedAt: date(r.reviewedAt),
        }
      : null,
    attachments: attachments.map(({ exif, ...a }) => ({
      ...a,
      url: `/files/${a.id}`,
      // EXIF (where and when, which phone) is for officers; the untouched file for admins.
      exif: forMember
        ? undefined
        : exif && {
            takenAt: exif.takenAt ? new Date(exif.takenAt) : null,
            camera: exif.camera,
            location:
              exif.lat !== null && exif.lng !== null ? { lat: exif.lat, lng: exif.lng } : null,
          },
      originalUrl: canDownloadOriginal(viewer.role) ? `/files/${a.id}/original` : undefined,
    })),
    events: events.map(({ actorRole, actorId, actorImage, ...e }) => {
      // Pelapor see staff as "Petugas"; a hidden reporter stays hidden: no face, no role.
      const masked =
        (forMember && !!actorRole && isStaff(actorRole)) ||
        (!r.reporterVisible && actorId === r.reporterId);
      return {
        ...e,
        actorName:
          forMember && actorRole && isStaff(actorRole)
            ? STAFF_NAME
            : !r.reporterVisible && actorId === r.reporterId
              ? HIDDEN_REPORTER
              : e.actorName,
        actorImage: masked ? null : (actorImage ?? null),
        actorRole: masked ? null : (actorRole ?? null),
        createdAt: new Date(e.createdAt),
      };
    }),
    assignees: assignees.map((a) => ({ ...a, assignedAt: new Date(a.assignedAt) })),
    canReview: rights.canReview,
    canComment: rights.canComment,
    canAssign: rights.canAssign,
    isAssignee: rights.isAssignee,
  };
}

const DECISION_LABEL = { accepted: "diterima", rejected: "ditolak" } as const;

export async function reviewReport(
  input: ReviewInput,
  scopeCode: string | null,
  reviewerId: string,
) {
  const report = await findInScope(input.code, { scopeCode });
  if (report.status === input.decision) {
    throw new ORPCError("CONFLICT", { message: `Laporan sudah ${DECISION_LABEL[input.decision]}` });
  }

  const outbox = await db.transaction(async (tx) => {
    // Guard against two reviewers acting at once: only update from the status we read.
    const updated = await tx
      .update(schema.reports)
      .set({ status: input.decision, reviewedBy: reviewerId, reviewedAt: new Date() })
      .where(and(eq(schema.reports.id, report.id), eq(schema.reports.status, report.status)))
      .returning({ id: schema.reports.id });
    if (!updated.length)
      throw new ORPCError("CONFLICT", {
        message: "Laporan baru saja ditinjau petugas lain. Muat ulang.",
      });

    await tx.insert(schema.reportEvents).values({
      reportId: report.id,
      actorId: reviewerId,
      type: "status_changed",
      fromStatus: report.status,
      toStatus: input.decision,
      body: input.note || null,
    });

    return notifyReportReviewed(tx, report, input.decision, input.note || null);
  });
  await sendOutbox(outbox);

  return { status: input.decision };
}

/** Whether a user may open a report's attachments: the reporter, or staff in scope. */
/** The untouched upload (no watermark, EXIF kept) is for admins and superadmins only. */
export const canDownloadOriginal = (role: string) => role === "admin" || role === "superadmin";

export async function canOpenAttachment(
  attachmentId: string,
  user: { id: string; role: string; regionCode?: string | null },
): Promise<{ storageKey: string; mimeType: string; name: string; reportCode: string } | null> {
  const staff = isStaff(user.role);
  const [found] = await rows<{
    storageKey: string;
    mimeType: string;
    name: string;
    reportCode: string;
  }>(sql`
    select a.storage_key as "storageKey", a.mime_type as "mimeType", a.original_name as name, r.code as "reportCode"
    from ${schema.reportAttachments} a
    join ${schema.reports} r on r.id = a.report_id
    join ${schema.regions} g on g.code = r.region_code
    where a.id = ${attachmentId}
      and (r.reporter_id = ${user.id} ${staff ? sql`or ${inScope(staffScope(user))}` : sql``})
  `);
  return found ?? null;
}

/** Saves a volunteer's report with its timeline entry and attachments (files removed on failure). */
export async function createReport(
  input: CreateInput,
  reporterId: string,
): Promise<{ code: string }> {
  const sameSubmission = async () => {
    if (!input.submissionKey) return null;
    const [r] = await db
      .select({ code: schema.reports.code })
      .from(schema.reports)
      .where(
        and(
          eq(schema.reports.reporterId, reporterId),
          eq(schema.reports.submissionKey, input.submissionKey),
        ),
      );
    return r ?? null;
  };
  // A resend of a report that was saved but whose answer never arrived.
  const earlier = await sameSubmission();
  if (earlier) return earlier;

  const [category] = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(and(eq(schema.categories.id, input.categoryId), eq(schema.categories.isActive, true)));
  if (!category) throw new ORPCError("BAD_REQUEST", { message: "Kategori tidak ditemukan" });
  const [child] = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(and(eq(schema.categories.parentId, category.id), eq(schema.categories.isActive, true)))
    .limit(1);
  if (child)
    throw new ORPCError("BAD_REQUEST", { message: "Pilih sub-kategori yang paling spesifik" });

  const { location, reporterLocation } = input;
  if (!location || !reporterLocation)
    throw new ORPCError("BAD_REQUEST", { message: "Lokasi wajib diisi" });
  // The schema checked what holds for every report; incident reports (not early information)
  // also need a precise fix with the incident close to the reporter.
  const [root] = await rows<{ code: string }>(sql`
    with recursive up as (
      select id, parent_id, code from ${schema.categories} where id = ${category.id}
      union all
      select c.id, c.parent_id, c.code from ${schema.categories} c join up on c.id = up.parent_id
    ) select code from up where parent_id is null`);
  const [issue] = locationIssues(input, needsOnSite(root?.code));
  if (issue) throw new ORPCError("BAD_REQUEST", { message: issue.message });

  // Region comes from the incident point, never from the client: the deepest region containing it.
  const point = sql`ST_SetSRID(ST_MakePoint(${location.lng}, ${location.lat}), 4326)`;
  const [region] = await db
    .select({ code: schema.regions.code })
    .from(schema.regions)
    .where(
      and(
        sql`${schema.regions.level} >= 2`,
        sql`ST_Contains(${schema.regions.boundary}, ${point})`,
      ),
    )
    .orderBy(desc(schema.regions.level))
    .limit(1);
  if (!region)
    throw new ORPCError("BAD_REQUEST", {
      message: "Titik kejadian berada di luar wilayah Jakarta",
    });

  // Check every file's real content before writing anything.
  const files = await Promise.all(
    input.attachments.map(async (file) => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mimeType = sniffType(bytes);
      if (!mimeType) {
        throw new ORPCError("BAD_REQUEST", {
          message: `File "${file.name}" bukan foto atau PDF yang valid`,
        });
      }
      const exif = mimeType.startsWith("image/") ? await readExif(bytes) : null;
      return { bytes, mimeType, name: file.name.slice(0, 200), sha256: sha256(bytes), exif };
    }),
  );

  const written: string[] = [];
  try {
    const { code, outbox } = await db.transaction(async (tx) => {
      const [report] = await tx
        .insert(schema.reports)
        .values({
          reporterId,
          categoryId: category.id,
          customCategory: input.customCategory || null,
          title: input.title,
          description: input.description,
          occurredAt: input.occurredAt,
          locationText: input.locationText,
          location: { x: location.lng, y: location.lat },
          reporterLocation: { x: reporterLocation.lng, y: reporterLocation.lat },
          reporterLocationAccuracy: reporterLocation.accuracy,
          reporterLocatedAt: reporterLocation.capturedAt,
          regionCode: region.code,
          suggestedAction: input.suggestedAction || null,
          stakeholder: input.stakeholder || null,
          urgency: input.urgency,
          sensitive: input.sensitive,
          submissionKey: input.submissionKey ?? null,
        })
        .returning({ id: schema.reports.id, code: schema.reports.code });
      if (!report) throw new Error("Report was not saved");

      await tx.insert(schema.reportEvents).values({
        reportId: report.id,
        actorId: reporterId,
        type: "created",
        toStatus: "submitted",
      });

      for (const f of files) {
        const storageKey = await putReportFile(f.bytes, f.mimeType);
        written.push(storageKey);
        await tx.insert(schema.reportAttachments).values({
          reportId: report.id,
          uploadedBy: reporterId,
          storageKey,
          originalName: f.name,
          mimeType: f.mimeType,
          sizeBytes: f.bytes.byteLength,
          sha256: f.sha256,
          exif: f.exif,
        });
      }
      const outbox = await notifyReportCreated(tx, {
        id: report.id,
        code: report.code,
        title: input.title,
        regionCode: region.code,
        urgency: input.urgency,
        reporterId,
      });
      return { code: report.code, outbox };
    });
    await sendOutbox(outbox);
    return { code };
  } catch (error) {
    // The rows were rolled back; remove the files that were already written.
    await removeFiles(written);
    // Two copies sent at once: the unique key let one through, answer with that one.
    const winner = await sameSubmission();
    if (winner) return winner;
    throw error;
  }
}
