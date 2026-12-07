// Small helpers for raw SQL aggregates shared by the dashboard, analysis and report queries.
import { schema } from "@fkdm/db";
import { eq, type SQL, sql } from "drizzle-orm";
import { db } from "./db.ts";

/** Reports are counted per day in Jakarta time, not UTC. */
export const TZ = "Asia/Jakarta";

export async function rows<T>(query: SQL): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

export type Bucket = "day" | "week" | "month" | "year";

/**
 * Report counts per bucket, zero-filled, oldest first. `base` selects the reports to count
 * (must expose `created_at`); the range starts `days` ago, or at the oldest report.
 */
export function trendPoints(base: SQL, bucket: Bucket, days: number | null) {
  const unit = sql.raw(`'${bucket}'`);
  const step = sql.raw(`'1 ${bucket}'`);
  const local = (col: SQL) => sql`(${col} at time zone ${TZ})`;
  const first = days
    ? sql`${local(sql`now()`)} - make_interval(days => ${days - 1})`
    : sql`coalesce((select min(${local(sql`created_at`)}) from base), ${local(sql`now()`)})`;
  return rows<{ start: string; count: number; accepted: number }>(sql`
    with base as (${base}),
    bounds as (select date_trunc(${unit}, ${first}) as first, date_trunc(${unit}, ${local(sql`now()`)}) as last),
    counts as (
      select date_trunc(${unit}, ${local(sql`created_at`)}) as start, count(*)::int as count,
        count(*) filter (where status = 'accepted')::int as accepted
      from base group by 1
    )
    select to_char(s.start, 'YYYY-MM-DD') as start, coalesce(c.count, 0)::int as count,
      coalesce(c.accepted, 0)::int as accepted
    from bounds, generate_series(bounds.first, bounds.last, ${step}::interval) as s(start)
    left join counts c on c.start = s.start
    order by s.start
  `);
}

/** Label for a staff member's scope: the region's name, or all of Jakarta. */
export async function scopeLabel(
  code: string | null,
): Promise<{ code: string | null; name: string }> {
  if (!code) return { code: null, name: "Seluruh Jakarta" };
  const [region] = await db
    .select({ name: schema.regions.name })
    .from(schema.regions)
    .where(eq(schema.regions.code, code));
  return { code, name: region?.name ?? code };
}
