// Escalation: an urgent report nobody decided on within its deadline is raised to the province
// officers (admins without a region or with the province, and superadmins), once.
import { REVIEW_SLA_HOURS } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { db } from "./db.ts";

/**
 * Raises urgent reports that went past their review deadline in the last 24 hours (older ones,
 * e.g. a backlog from before this ran, are left alone rather than flooding the officers).
 * Returns how many notifications were written; push picks them up like any other.
 */
export async function escalateLateReports(): Promise<number> {
  const hours = REVIEW_SLA_HOURS.high;
  const sent = (await db.execute(sql`
    with late as (
      update reports r set escalated_at = now()
      where r.status = 'submitted' and r.deleted_at is null and r.escalated_at is null
        and r.urgency = 'high'
        and r.created_at < now() - make_interval(hours => ${hours}::int)
        and r.created_at > now() - make_interval(hours => ${hours}::int + 24)
      returning r.code, r.title
    )
    insert into notifications (user_id, type, title, body, url, data)
    select u.id, 'report_escalated', 'Belum ditinjau: ' || l.title,
      l.code || ' mendesak, lewat ' || ${hours}::int || ' jam tanpa keputusan.',
      '/admin/reports/' || l.code, jsonb_build_object('code', l.code)
    from late l join users u
      on u.role in ('admin', 'superadmin') and u.status = 'active' and u.deleted_at is null
      and (u.region_code is null or length(u.region_code) <= 2)
    returning id`)) as unknown as { id: string }[];
  return sent.length;
}
