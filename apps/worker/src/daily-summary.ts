// Morning email for pemantau: yesterday (WIB) in their region, what still waits, what spikes.
import { loadRules, spikeSignals } from "@fkdm/db";
import { readPrefs } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { db } from "./db.ts";
import { sendEmailJob } from "./mail/send.ts";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";

type Figures = {
  incoming: number;
  urgent: number;
  accepted: number;
  rejected: number;
  waiting: number;
  late: number;
};

/** Sends the summary to every active pemantau with a real email; returns how many were sent. */
export async function sendDailySummaries(): Promise<number> {
  const { sla } = await loadRules(db);
  const viewers = (await db.execute(sql`
    select u.name, u.email, u.region_code as "regionCode", u.prefs,
      case when length(coalesce(u.region_code, '')) <= 2 then 'DKI Jakarta' else g.name end as region
    from users u left join regions g on g.code = u.region_code
    where u.role = 'viewer' and u.status = 'active' and u.deleted_at is null
      and u.email not like '%.invalid'`)) as unknown as {
    name: string;
    email: string;
    regionCode: string | null;
    region: string;
    prefs: unknown;
  }[];
  const date = new Date(Date.now() - 86_400_000).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  let sent = 0;
  // Pemantau who turned the morning email off in their profile are skipped.
  for (const v of viewers.filter((x) => readPrefs(x.prefs).emailDaily)) {
    const scope = v.regionCode ? sql`g.path <@ ${v.regionCode}::ltree` : sql`true`;
    // "Yesterday" is the whole previous day in Jakarta time (day.today = today 00:00 WIB).
    const [f] = (await db.execute(sql`
      with day as (
        select date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' as today
      )
      select
        count(*) filter (where r.created_at >= day.today - interval '1 day' and r.created_at < day.today)::int as incoming,
        count(*) filter (where r.created_at >= day.today - interval '1 day' and r.created_at < day.today
          and r.urgency = 'high')::int as urgent,
        count(*) filter (where r.reviewed_at >= day.today - interval '1 day' and r.reviewed_at < day.today
          and r.status = 'accepted')::int as accepted,
        count(*) filter (where r.reviewed_at >= day.today - interval '1 day' and r.reviewed_at < day.today
          and r.status = 'rejected')::int as rejected,
        count(*) filter (where r.status = 'submitted')::int as waiting,
        count(*) filter (where r.status = 'submitted' and r.created_at < now() - make_interval(hours =>
          case when r.urgency = 'high' then ${sla.high}::int else ${sla.normal}::int end))::int as late
      from reports r join regions g on g.code = r.region_code cross join day
      where r.deleted_at is null and ${scope}`)) as unknown as Figures[];
    const topFields = (await db.execute(sql`
      with day as (
        select date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' as today
      )
      select f.name, count(*)::int as count
      from reports r join regions g on g.code = r.region_code cross join day
      join categories c on c.id = r.category_id
      left join categories p on p.id = c.parent_id
      left join categories gp on gp.id = p.parent_id
      join categories f on f.id = case when gp.id is not null then p.id else c.id end
      where r.deleted_at is null and ${scope}
        and r.created_at >= day.today - interval '1 day' and r.created_at < day.today
      group by f.name order by count desc, f.name limit 3`)) as unknown as {
      name: string;
      count: number;
    }[];
    const spikes = (await spikeSignals(db, v.regionCode))
      .slice(0, 5)
      .map(
        (s) =>
          `${s.level === "lonjakan" ? "Lonjakan" : "Naik"} ${s.fieldName} di Kec. ${s.districtName} (${s.recent} laporan dalam 7 hari)`,
      );
    try {
      await sendEmailJob({
        template: "daily-summary",
        to: v.email,
        data: {
          name: v.name,
          region: v.region.replace(/^(Kota|Kabupaten) Administrasi /, ""),
          date,
          ...(f ?? { incoming: 0, urgent: 0, accepted: 0, rejected: 0, waiting: 0, late: 0 }),
          topFields,
          spikes,
          url: `${WEB_URL}/admin`,
        },
      });
      sent++;
    } catch (error) {
      console.error(
        "daily summary failed",
        v.email.replace(/(.).*@/, "$1…@"),
        (error as Error).message,
      );
    }
  }
  return sent;
}
