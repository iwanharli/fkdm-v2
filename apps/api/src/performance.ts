// Regional performance: how each region below the chosen one handles its reports in the period
// (decided, on time against the review deadline, still waiting, late, active reporters).
import { loadRules, schema } from "@fkdm/db";
import { type dashboardInput, regionWithin, type z } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { db } from "./db.ts";
import { reportFilters } from "./reports.ts";
import { rows } from "./sql.ts";

type Row = {
  code: string;
  name: string;
  total: number;
  decided: number;
  onTime: number;
  medianHours: number | null;
  waiting: number;
  late: number;
  reporters: number;
};

// Region codes by depth: 31 (province) > 31.71 (city) > 31.71.01 (district) > 31.71.01.1001.
const LEVELS = [
  { length: 5, level: "kota" },
  { length: 8, level: "kecamatan" },
  { length: 13, level: "kelurahan" },
] as const;

export async function regionPerformance(
  scope: string | null,
  input: z.output<typeof dashboardInput>,
) {
  const region = regionWithin(input.regionCode, scope);
  const next = LEVELS.find((l) => l.length > (region?.length ?? 2)) ?? LEVELS[2];
  const { sla: hours } = await loadRules(db);
  const sla = sql`make_interval(hours => case when r.urgency = 'high'
    then ${hours.high}::int else ${hours.normal}::int end)`;
  const found = await rows<Row>(sql`
    select left(r.region_code, ${next.length}::int) as code, c.name,
      count(*)::int as total,
      count(*) filter (where r.status <> 'submitted')::int as decided,
      count(*) filter (where r.reviewed_at is not null and r.reviewed_at <= r.created_at + ${sla})::int as "onTime",
      percentile_cont(0.5) within group (order by extract(epoch from r.reviewed_at - r.created_at) / 3600)
        filter (where r.reviewed_at is not null) as "medianHours",
      count(*) filter (where r.status = 'submitted')::int as waiting,
      count(*) filter (where r.status = 'submitted' and r.created_at < now() - ${sla})::int as late,
      count(distinct r.reporter_id)::int as reporters
    from ${schema.reports} r
    join ${schema.regions} g on g.code = r.region_code
    join ${schema.regions} c on c.code = left(r.region_code, ${next.length}::int)
    where ${reportFilters(
      { scopeCode: scope },
      { days: input.days, from: input.from, to: input.to, regionCode: region ?? undefined },
    )} and length(r.region_code) >= ${next.length}::int
    group by 1, 2
    order by total desc, c.name`);
  return {
    rows: found.map((r) => ({
      ...r,
      medianHours: r.medianHours === null ? null : Number(r.medianHours),
    })),
    level: next.level,
  };
}
