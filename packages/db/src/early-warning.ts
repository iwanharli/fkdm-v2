// Early-warning counts, shared by the API (the page) and the worker (the alerts): per district
// and field (bidang), reports in the recent window and the weekly average before it.
import { SPIKE_BASELINE_WEEKS, SPIKE_WINDOW_DAYS, type SpikeLevel, spikeLevel } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import type { Db } from "./index.ts";
import { loadRules } from "./rules.ts";
import * as schema from "./schema/index.ts";

export type SpikeSignal = {
  districtCode: string;
  districtName: string;
  cityName: string | null;
  fieldId: string;
  fieldName: string;
  fieldCode: string;
  fieldColor: string | null;
  recent: number;
  weeklyAverage: number;
  level: SpikeLevel;
};

/** Districts and fields reported more than usual, strongest first; `scope` limits the region. */
export async function spikeSignals(db: Db, scope: string | null): Promise<SpikeSignal[]> {
  const rules = await loadRules(db);
  const days = SPIKE_WINDOW_DAYS;
  const history = SPIKE_BASELINE_WEEKS * 7;
  const found = (await db.execute(sql`
    with base as (
      select left(r.region_code, 8) as district, r.created_at,
        -- Field = the category's ancestor just below the report type; a field counts as itself.
        case when gp.id is not null then p.id else c.id end as field_id
      from ${schema.reports} r
      join ${schema.regions} g on g.code = r.region_code
      join ${schema.categories} c on c.id = r.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      left join ${schema.categories} gp on gp.id = p.parent_id
      where r.deleted_at is null and length(r.region_code) >= 8
        and ${scope ? sql`g.path <@ ${scope}::ltree` : sql`true`}
        and r.created_at >= now() - make_interval(days => ${days + history}::int)
    )
    select b.district as "districtCode", d.name as "districtName", city.name as "cityName",
      f.id as "fieldId", f.name as "fieldName", f.code as "fieldCode", f.color as "fieldColor",
      count(*) filter (where b.created_at >= now() - make_interval(days => ${days}::int))::int as recent,
      (count(*) filter (where b.created_at < now() - make_interval(days => ${days}::int)))::float
        / ${SPIKE_BASELINE_WEEKS}::int as "weeklyAverage"
    from base b
    join ${schema.regions} d on d.code = b.district
    left join ${schema.regions} city on city.code = left(b.district, 5)
    join ${schema.categories} f on f.id = b.field_id
    group by 1, 2, 3, 4, 5, 6, 7
    having count(*) filter (where b.created_at >= now() - make_interval(days => ${days}::int)) >= ${rules.rise.min}::int`)) as unknown as Omit<
    SpikeSignal,
    "level"
  >[];
  const usual = (s: { weeklyAverage: number }) => Math.max(s.weeklyAverage, 0.5);
  return found
    .map((r) => ({ ...r, level: spikeLevel(r.recent, r.weeklyAverage, rules) }))
    .filter((r): r is SpikeSignal => r.level !== null)
    .sort(
      (a, b) =>
        Number(b.level === "lonjakan") - Number(a.level === "lonjakan") ||
        b.recent / usual(b) - a.recent / usual(a),
    );
}
