// Small helpers for raw SQL aggregates shared by the dashboard, analysis and report queries.
import { schema } from "@fkdm/db";
import { eq, type SQL, sql } from "drizzle-orm";
import { db } from "./db.ts";

/** Reports are counted per day in Jakarta time, not UTC. */
export const TZ = "Asia/Jakarta";

/** Runs a raw query, on `exec` when given (e.g. inside a transaction). */
export async function rows<T>(query: SQL, exec: Pick<typeof db, "execute"> = db): Promise<T[]> {
  return (await exec.execute(query)) as unknown as T[];
}

export type Bucket = "day" | "week" | "month" | "year";

/**
 * Report counts per bucket, zero-filled, oldest first. `base` selects the reports to count
 * (must expose `created_at`); the range starts `days` ago, or at the oldest report.
 */
/** The period a page shows: the last `days` days, or a custom range of WIB dates. */
export type Period = { days: number | null; from?: string; to?: string };

/** Number of days a period spans, or null for "all time" (no lower bound). */
export function periodDays(p: Period): number | null {
  if (p.from) {
    const end = p.to ? new Date(`${p.to}T00:00:00Z`) : new Date();
    return Math.max(
      1,
      Math.floor((end.getTime() - new Date(`${p.from}T00:00:00Z`).getTime()) / 86_400_000) + 1,
    );
  }
  return p.to ? null : p.days;
}

export function trendPoints(base: SQL, bucket: Bucket, period: Period) {
  const unit = sql.raw(`'${bucket}'`);
  const step = sql.raw(`'1 ${bucket}'`);
  const local = (col: SQL) => sql`(${col} at time zone ${TZ})`;
  const first = period.from
    ? sql`${period.from}::date::timestamp`
    : period.days && !period.to
      ? sql`${local(sql`now()`)} - make_interval(days => ${period.days - 1})`
      : sql`coalesce((select min(${local(sql`created_at`)}) from base), ${local(sql`now()`)})`;
  const last = period.to ? sql`${period.to}::date::timestamp` : local(sql`now()`);
  return rows<{ start: string; count: number; accepted: number }>(sql`
    with base as (${base}),
    bounds as (select date_trunc(${unit}, ${first}) as first, date_trunc(${unit}, ${last}) as last),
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
