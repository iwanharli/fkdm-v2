// Warnings officers send to the pelapor of a region (a planned brawl tonight, a flood warning):
// on the pelapor's home page until they end, and one in-app notification when sent.
import { schema } from "@fkdm/db";
import type { AreaAlert, areaAlertInput, z } from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { type SQL, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { audit } from "./management.ts";
import { rows } from "./sql.ts";

/** Region codes nest by prefix: 31 > 31.71 > 31.71.01 > 31.71.01.1001. */
const within = (code: SQL | string, scope: SQL | string) =>
  sql`(${code} = ${scope} or ${code} like ${scope} || '.%')`;

/**
 * Pelapor an alert concerns: those in its region, and those above it (a district or city pelapor
 * keeps an eye on the villages below). A Jakarta-wide alert (null region) concerns everyone.
 */
const concerns = (alertRegion: SQL, userRegion: SQL) =>
  sql`(${alertRegion} is null or ${within(userRegion, alertRegion)} or ${within(alertRegion, userRegion)})`;

const inScope = (scope: string | null) =>
  scope ? sql`(a.region_code is null or ${within(sql`a.region_code`, scope)})` : sql`true`;

export async function listAlerts(scope: string | null): Promise<AreaAlert[]> {
  const found = await rows<
    Omit<AreaAlert, "createdAt" | "endsAt"> & { createdAt: string; endsAt: string }
  >(sql`
    select a.id, a.region_code as "regionCode", g.name as "regionName", a.title, a.body,
      a.created_at as "createdAt", a.ends_at as "endsAt", u.name as "createdBy",
      a.ends_at > now() as active,
      (select count(*)::int from ${schema.notifications} n
        where n.type = 'area_alert' and n.data->>'alertId' = a.id::text) as recipients
    from ${schema.areaAlerts} a
    join ${schema.users} u on u.id = a.created_by
    left join ${schema.regions} g on g.code = a.region_code
    where ${inScope(scope)}
    order by a.created_at desc limit 100`);
  return found.map((a) => ({ ...a, createdAt: new Date(a.createdAt), endsAt: new Date(a.endsAt) }));
}

export async function createAlert(
  user: { id: string; scope: string | null },
  input: z.output<typeof areaAlertInput>,
) {
  const { regionCode, title, body, hours } = input;
  // Officers warn their own region only; Jakarta-wide only those without a region.
  if (
    user.scope &&
    !(regionCode && (regionCode === user.scope || regionCode.startsWith(`${user.scope}.`)))
  )
    throw new ORPCError("FORBIDDEN", { message: "Pilih wilayah di dalam wilayah tugas Anda" });

  const { id, recipients } = await db.transaction(async (tx) => {
    const [alert] = await tx
      .insert(schema.areaAlerts)
      .values({
        regionCode,
        title,
        body,
        createdBy: user.id,
        endsAt: new Date(Date.now() + hours * 3_600_000),
      })
      .returning({ id: schema.areaAlerts.id });
    if (!alert) throw new Error("Alert was not saved");
    const sent = await rows<{ id: string }>(
      sql`
      insert into ${schema.notifications} (user_id, type, title, body, url, data)
      select u.id, 'area_alert', ${`Peringatan: ${title}`}, ${body}, '/dashboard',
        ${JSON.stringify({ alertId: alert.id })}::jsonb
      from ${schema.users} u
      where u.role = 'member' and u.status = 'active' and u.deleted_at is null
        and ${concerns(sql`${regionCode}::text`, sql`u.region_code`)}
      returning id`,
      tx,
    );
    return { id: alert.id, recipients: sent.length };
  });
  await audit({ id: user.id }, "area_alert.create", "area_alert", id, { regionCode, recipients });
  return { id, recipients };
}

/** Ends an alert early (it leaves the pelapor's home page). */
export async function endAlert(user: { id: string; scope: string | null }, id: string) {
  const ended = await rows<{ id: string }>(sql`
    update ${schema.areaAlerts} a set ends_at = now()
    where a.id = ${id} and a.ends_at > now()
      and ${user.scope ? sql`a.region_code is not null and ${within(sql`a.region_code`, user.scope)}` : sql`true`}
    returning a.id`);
  if (!ended.length) throw new ORPCError("NOT_FOUND", { message: "Peringatan tidak ditemukan" });
  await audit({ id: user.id }, "area_alert.end", "area_alert", id);
  return { ok: true as const };
}

/** Alerts in force for one pelapor's area, for their home page. */
export async function activeAlertsFor(regionCode: string | null) {
  const found = await rows<{
    id: string;
    title: string;
    body: string;
    regionName: string | null;
    endsAt: string;
  }>(sql`
    select a.id, a.title, a.body, g.name as "regionName", a.ends_at as "endsAt"
    from ${schema.areaAlerts} a left join ${schema.regions} g on g.code = a.region_code
    where a.ends_at > now() and ${concerns(sql`a.region_code`, sql`${regionCode}::text`)}
    order by a.created_at desc limit 5`);
  return found.map((a) => ({ ...a, endsAt: new Date(a.endsAt) }));
}
