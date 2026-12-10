// Places where reports keep coming back: nearby reports (DBSCAN, 200 m) over the four weeks up to
// the given one, seen in at least two of those weeks and again in the last. Shared by the weekly
// analysis and the agency briefs.
import { schema } from "@fkdm/db";
import type { Hotspot } from "@fkdm/shared";
import { type SQL, sql } from "drizzle-orm";
import { db } from "../db.ts";

const TZ = "Asia/Jakarta";
const rows = async <T>(q: SQL) => (await db.execute(q)) as unknown as T[];

export async function recurringHotspots(
  scope: string | null,
  weekStart: string,
  categoryIds: string[] | null = null,
  limit = 5,
): Promise<Hotspot[]> {
  if (categoryIds && !categoryIds.length) return [];
  const inScope = scope ? sql`g.path <@ ${scope}::ltree` : sql`true`;
  const inCategories = categoryIds
    ? sql`r.category_id in (${sql.join(
        categoryIds.map((id) => sql`${id}::uuid`),
        sql`, `,
      )})`
    : sql`true`;
  const start = sql`((${weekStart}::date - 21)::timestamp at time zone ${TZ})`;
  const found = await rows<{
    lat: number;
    lng: number;
    village: string | null;
    district: string | null;
    count: number;
    weeks: number;
    field: string | null;
    codes: string[];
    lastAt: string;
  }>(sql`
    with pts as (
      select r.code, r.created_at, r.location, r.region_code,
        coalesce(case when gp.id is not null then p.name end, c.name) as field,
        floor(extract(epoch from r.created_at - ${start}) / 604800)::int as wk
      from ${schema.reports} r
      join ${schema.regions} g on g.code = r.region_code
      left join ${schema.categories} c on c.id = r.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      left join ${schema.categories} gp on gp.id = p.parent_id
      -- Rejected reports and v1 points of doubtful accuracy do not make a place recurring.
      where r.deleted_at is null and r.status <> 'rejected' and r.location is not null
        and r.location_quality is null and ${inScope} and ${inCategories}
        and r.created_at >= ${start}
        and r.created_at < ((${weekStart}::date + 7)::timestamp at time zone ${TZ})
    ), clustered as (
      select *, ST_ClusterDBSCAN(ST_Transform(location, 3857), eps := 200, minpoints := 3)
        over () as cid
      from pts
    ), groups as (
      select cid, count(*)::int as count, count(distinct wk)::int as weeks,
        ST_Centroid(ST_Collect(location)) as center,
        mode() within group (order by region_code) as region,
        mode() within group (order by field) as field,
        (array_agg(code order by created_at desc))[1:5] as codes,
        max(created_at) as last_at
      from clustered where cid is not null
      group by cid
      having count(distinct wk) >= 2 and bool_or(wk = 3)
    )
    select ST_Y(center) as lat, ST_X(center) as lng, v.name as village, d.name as district,
      count, weeks, field, codes, (last_at at time zone ${TZ})::date::text as "lastAt"
    from groups
    left join ${schema.regions} v on v.code = groups.region
    left join ${schema.regions} d on d.code = left(groups.region, 8)
    order by weeks desc, count desc
    limit ${limit}`);
  return found.map((h) => ({
    lat: Math.round(h.lat * 1e6) / 1e6,
    lng: Math.round(h.lng * 1e6) / 1e6,
    place:
      [h.village, h.district && h.district !== h.village ? `Kec. ${h.district}` : null]
        .filter(Boolean)
        .join(", ") || "Lokasi tanpa wilayah",
    count: h.count,
    weeks: h.weeks,
    field: h.field,
    codes: h.codes,
    lastAt: h.lastAt,
  }));
}
