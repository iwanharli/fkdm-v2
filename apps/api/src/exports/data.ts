// Rows for list exports: the same filters and scope as the report list, every column at once.
import { schema } from "@fkdm/db";
import {
  HIDDEN_REPORTER,
  type ReportStatus,
  type reportExportOrders,
  type reportsListInput,
  type z,
} from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { type Access, reporterVisible, reportFilters } from "../reports.ts";
import { rows } from "../sql.ts";

type Filters = Omit<z.output<typeof reportsListInput>, "page" | "pageSize">;

export type ExportRow = {
  id: string;
  /** Sensitive report: reporter hidden where not allowed, photos never in bulk documents. */
  sensitive: boolean;
  code: string;
  title: string;
  description: string;
  suggestedAction: string | null;
  stakeholder: string | null;
  kind: string | null;
  field: string | null;
  category: string | null;
  urgency: "normal" | "high";
  status: ReportStatus;
  reviewer: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  occurredAt: Date;
  createdAt: Date;
  city: string | null;
  district: string | null;
  village: string | null;
  locationText: string;
  lat: number | null;
  lng: number | null;
  reporter: string;
  reporterCode: string;
  reporterEmail: string;
  reporterPhone: string | null;
  assignees: string | null;
  attachments: number;
};

/** Up to `limit` reports and how many match in total; by default oldest incident first like v1's documents. */
const ORDER = {
  occurredAsc: sql`r.occurred_at, r.created_at, r.id`,
  createdDesc: sql`r.created_at desc, r.id`,
  createdAsc: sql`r.created_at, r.id`,
} satisfies Record<keyof typeof reportExportOrders, unknown>;

export async function exportRows(
  access: Access,
  filters: Filters,
  limit: number,
  order: keyof typeof reportExportOrders = "occurredAsc",
) {
  const where = reportFilters(access, filters);
  const visible = reporterVisible(access);
  const hide = (col: ReturnType<typeof sql>, hidden: string | null) =>
    sql`case when ${visible} then ${col} else ${hidden} end`;
  const status = filters.status ? sql` and r.status = ${filters.status}` : sql``;
  const found = await rows<ExportRow & { total: number }>(sql`
    select r.id, r.sensitive, r.code, r.title, r.description, r.suggested_action as "suggestedAction", r.stakeholder,
      -- Categories are kind (Informasi Awal / Laporan Kejadian) > field > sub-category.
      coalesce(gp.name, p.name, c.name) as kind,
      case when gp.id is not null then p.name when p.id is not null then c.name end as field,
      -- A two-level (v1) category is a field without a sub-category.
      coalesce(case when gp.id is not null then c.name end, r.custom_category) as category,
      r.urgency, r.status, rv.name as reviewer, r.reviewed_at as "reviewedAt",
      (select e.body from ${schema.reportEvents} e where e.report_id = r.id and e.type = 'status_changed'
        order by e.created_at desc limit 1) as "reviewNote",
      r.occurred_at as "occurredAt", r.created_at as "createdAt",
      city.name as city, d.name as district, case when length(r.region_code) = 13 then g.name end as village,
      r.location_text as "locationText", ST_Y(r.location) as lat, ST_X(r.location) as lng,
      ${hide(sql`u.name`, HIDDEN_REPORTER)} as reporter, ${hide(sql`u.code`, "")} as "reporterCode",
      ${hide(sql`u.email`, "")} as "reporterEmail", ${hide(sql`u.phone`, null)} as "reporterPhone",
      (select string_agg(au.name || ' (' || au.code || ')', ', ' order by a.created_at)
        from ${schema.reportAssignees} a join ${schema.users} au on au.id = a.user_id
        where a.report_id = r.id) as assignees,
      (select count(*)::int from ${schema.reportAttachments} f where f.report_id = r.id) as attachments,
      count(*) over ()::int as total
    from ${schema.reports} r
    join ${schema.regions} g on g.code = r.region_code
    join ${schema.users} u on u.id = r.reporter_id
    left join ${schema.users} rv on rv.id = r.reviewed_by
    left join ${schema.regions} d on d.code = left(r.region_code, 8) and length(r.region_code) >= 8
    left join ${schema.regions} city on city.code = left(r.region_code, 5) and length(r.region_code) >= 5
    left join ${schema.categories} c on c.id = r.category_id
    left join ${schema.categories} p on p.id = c.parent_id
    left join ${schema.categories} gp on gp.id = p.parent_id
    where ${where}${status}
    order by ${ORDER[order]}
    limit ${limit}
  `);
  const total = found[0]?.total ?? 0;
  const items = found.map(({ total: _, ...r }) => ({
    ...r,
    lat: r.lat === null ? null : Number(r.lat),
    lng: r.lng === null ? null : Number(r.lng),
    occurredAt: new Date(r.occurredAt),
    createdAt: new Date(r.createdAt),
    reviewedAt: r.reviewedAt ? new Date(r.reviewedAt) : null,
  }));
  return { items, total };
}

/**
 * Totals for the documentation cover: by status, urgent, and by region one level below
 * `base` (the chosen region, or the staff member's own; Jakarta-wide = by city).
 */
export async function exportSummary(access: Access, filters: Filters, base: string | null) {
  const where = reportFilters(access, filters);
  const status = filters.status ? sql` and r.status = ${filters.status}` : sql``;
  const len = !base ? 5 : base.length < 8 ? 8 : 13;
  const from = sql`from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code`;
  const [[totals], byArea] = await Promise.all([
    rows<{
      total: number;
      submitted: number;
      accepted: number;
      rejected: number;
      urgent: number;
    }>(sql`
      select count(*)::int as total,
        count(*) filter (where r.status = 'submitted')::int as submitted,
        count(*) filter (where r.status = 'accepted')::int as accepted,
        count(*) filter (where r.status = 'rejected')::int as rejected,
        count(*) filter (where r.urgency = 'high')::int as urgent
      ${from} where ${where}${status}`),
    rows<{ name: string; count: number }>(sql`
      select coalesce(a.name, 'Tanpa wilayah') as name, count(*)::int as count
      ${from} left join ${schema.regions} a on a.code = left(r.region_code, ${len}) and length(r.region_code) >= ${len}
      where ${where}${status}
      group by a.name order by count desc, a.name limit 15`),
  ]);
  return { ...(totals ?? { total: 0, submitted: 0, accepted: 0, rejected: 0, urgent: 0 }), byArea };
}
