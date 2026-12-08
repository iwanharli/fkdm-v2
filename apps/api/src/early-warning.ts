// Early warning: per district and field (bidang), this week's reports against the weekly average
// of the four weeks before. Counts only, so sensitive reports need no masking.
import { schema } from "@fkdm/db";
import { SPIKE_BASELINE_WEEKS, SPIKE_WINDOW_DAYS, type SpikeLevel, spikeLevel } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { reportFilters } from "./reports.ts";
import { rows } from "./sql.ts";

type Row = {
  districtCode: string;
  districtName: string;
  cityName: string | null;
  fieldId: string;
  fieldName: string;
  fieldCode: string;
  fieldColor: string | null;
  recent: number;
  weeklyAverage: number;
};

export async function earlyWarning(scope: string | null) {
  const days = SPIKE_WINDOW_DAYS;
  const history = SPIKE_BASELINE_WEEKS * 7;
  const found = await rows<Row>(sql`
    with base as (
      select left(r.region_code, 8) as district, r.created_at,
        -- Field = the category's ancestor just below the report type; a field counts as itself.
        case when gp.id is not null then p.id else c.id end as field_id
      from ${schema.reports} r
      join ${schema.regions} g on g.code = r.region_code
      join ${schema.categories} c on c.id = r.category_id
      left join ${schema.categories} p on p.id = c.parent_id
      left join ${schema.categories} gp on gp.id = p.parent_id
      where ${reportFilters({ scopeCode: scope }, {})} and length(r.region_code) >= 8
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
    having count(*) filter (where b.created_at >= now() - make_interval(days => ${days}::int)) >= 2`);

  const signals = found
    .map((r) => ({ ...r, level: spikeLevel(r.recent, r.weeklyAverage) }))
    .filter((r): r is Row & { level: SpikeLevel } => r.level !== null)
    .sort(
      (a, b) =>
        Number(b.level === "lonjakan") - Number(a.level === "lonjakan") ||
        b.recent / Math.max(b.weeklyAverage, 0.5) - a.recent / Math.max(a.weeklyAverage, 0.5),
    );
  return { signals };
}
