// Data for the distribution map: region outlines and report points.
import { schema } from "@fkdm/db";
import type { MapPoint, mapPointsInput, RegionShape, z } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { reportFilters } from "./reports.ts";
import { rows } from "./sql.ts";

// Simplification tolerance in degrees per level (~55 m, 30 m, 10 m): small payloads, same look.
const TOLERANCE: Record<number, number> = { 2: 0.0005, 3: 0.0003, 4: 0.0001 };

/**
 * A region's outline for the maps. The stored city and district outlines are coarse and do not line
 * up with each other, so every level above the village is drawn as the union of its villages; each
 * part is rebuilt from its outer ring, which drops the slivers left between village outlines. A
 * village keeps its own outline. Every level then shares the same edges.
 */
const outline = sql`coalesce(
  (select ST_Collect(ST_MakePolygon(ST_ExteriorRing(d.geom)))
     from (select (ST_Dump(ST_Union(k.boundary))).geom
             from ${schema.regions} k
            where length(k.code) = 13 and k.code like r.code || '.%') d),
  r.boundary)`;

export async function getRegionShapes(parentCode: string): Promise<RegionShape[]> {
  const found = await rows<{ code: string; name: string; level: number; geometry: string }>(sql`
    select r.code, r.name, r.level,
      ST_AsGeoJSON(ST_SimplifyPreserveTopology(${outline}, ${TOLERANCE[parentCode.split(".").length + 1] ?? 0.0001}), 6) as geometry
    from ${schema.regions} r
    where r.parent_code = ${parentCode} and r.boundary is not null
    order by r.name
  `);
  return found.map((r) => ({
    code: r.code,
    name: r.name,
    level: r.level,
    geometry: JSON.parse(r.geometry),
  }));
}

export async function getRegionShape(code: string): Promise<RegionShape | null> {
  const [r] = await rows<{ code: string; name: string; level: number; geometry: string }>(sql`
    select r.code, r.name, r.level,
      ST_AsGeoJSON(ST_SimplifyPreserveTopology(${outline}, ${TOLERANCE[code.split(".").length] ?? 0.0005}), 6) as geometry
    from ${schema.regions} r
    where r.code = ${code} and r.boundary is not null
  `);
  return r
    ? { code: r.code, name: r.name, level: r.level, geometry: JSON.parse(r.geometry) }
    : null;
}

// shortcut: returns every matching point (capped); switch to server-side clustering or tiles past ~20k reports.
const MAX_POINTS = 10_000;

export async function getMapPoints(
  scopeCode: string | null,
  input: z.output<typeof mapPointsInput>,
): Promise<MapPoint[]> {
  const where = reportFilters({ scopeCode }, input);
  return rows<MapPoint>(sql`
    with recursive tree as (
      select id, color, null::text as field_color, 1 as depth from ${schema.categories} where parent_id is null
      union all
      select c.id, c.color, case when t.depth = 1 then c.color else coalesce(t.field_color, c.color) end, t.depth + 1
      from ${schema.categories} c join tree t on c.parent_id = t.id
    )
    select r.code, r.title, r.status, r.urgency,
      ST_Y(r.location) as lat, ST_X(r.location) as lng,
      coalesce(t.field_color, t.color) as color
    from ${schema.reports} r
    join ${schema.regions} g on g.code = r.region_code
    left join tree t on t.id = r.category_id
    where ${where} ${input.status ? sql`and r.status = ${input.status}` : sql``} and r.location is not null
    order by r.created_at desc
    limit ${MAX_POINTS}
  `);
}
