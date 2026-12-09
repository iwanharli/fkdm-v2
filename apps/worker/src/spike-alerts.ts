// Early-warning alerts: a new spike (district + field) is announced once a week to the officers
// whose region covers that district (admins, superadmins, pemantau); push picks them up.
import { spikeSignals } from "@fkdm/db";
import { sql } from "drizzle-orm";
import { db } from "./db.ts";

/** Writes notifications for spikes not yet announced this week; returns how many. */
export async function notifySpikes(): Promise<number> {
  const spikes = (await spikeSignals(db, null)).filter((s) => s.level === "lonjakan");
  let written = 0;
  for (const s of spikes) {
    const usual =
      s.weeklyAverage > 0
        ? `biasanya ${s.weeklyAverage.toFixed(1).replace(".", ",")} per minggu`
        : "sebelumnya tidak ada";
    const sent = (await db.execute(sql`
      with key as (
        select ${`${s.districtCode}:${s.fieldId}:`} ||
          to_char(date_trunc('week', now() at time zone 'Asia/Jakarta'), 'YYYY-MM-DD') as k
      )
      insert into notifications (user_id, type, title, body, url, data)
      select u.id, 'spike', ${`Lonjakan ${s.fieldName} di Kec. ${s.districtName}`},
        ${`${s.recent} laporan dalam 7 hari (${usual}).`}, '/admin/early-warning',
        jsonb_build_object('key', key.k)
      from users u cross join key
      where u.role in ('admin', 'superadmin', 'viewer') and u.status = 'active' and u.deleted_at is null
        and (u.role = 'superadmin' or u.region_code is null
          or ${s.districtCode} = u.region_code or ${s.districtCode} like u.region_code || '.%')
        and not exists (
          select 1 from notifications n where n.type = 'spike' and n.data->>'key' = key.k
        )
      returning id`)) as unknown as { id: string }[];
    written += sent.length;
  }
  return written;
}
