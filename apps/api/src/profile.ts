// The signed-in account's own profile. Name and phone only: email, role and region decide
// access, so a superadmin changes them (management.ts).
import { loadRules, schema } from "@fkdm/db";
import {
  AUDIT_ACTION_LABEL,
  type AvatarPreset,
  type NotificationPrefs,
  type Profile,
  type profileInput,
  readPrefs,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { and, eq, gt, sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "./db.ts";
import { audit, blank, rethrowConflict } from "./management.ts";
import { afterAccountChange } from "./matrix/chat.ts";
import { rows, TZ } from "./sql.ts";
import { readStoredFile, removeFiles, writeStoredFile } from "./storage.ts";

export async function getProfile(userId: string): Promise<Profile> {
  const [p] = await rows<Profile>(sql`
    select u.id, u.code, u.name, u.email, u.email_verified as "emailVerified", u.phone, u.role, u.region_code as "regionCode",
      u.created_at as "createdAt", u.image, u.last_active_at as "lastActiveAt",
      (select string_agg(r.name, ' › ' order by length(r.code))
         from ${schema.regions} r
         where u.region_code is not null and (length(r.code) > 2 or u.region_code = r.code)
           and u.region_code like r.code || '%') as "regionName"
    from ${schema.users} u where u.id = ${userId}
  `);
  if (!p) throw new ORPCError("NOT_FOUND");
  return {
    ...p,
    createdAt: new Date(p.createdAt),
    lastActiveAt: p.lastActiveAt ? new Date(p.lastActiveAt) : null,
  };
}

export async function updateProfile(userId: string, input: z.output<typeof profileInput>) {
  const changes = { name: input.name, phone: blank(input.phone) };
  try {
    await db.update(schema.users).set(changes).where(eq(schema.users.id, userId));
  } catch (e) {
    rethrowConflict(e);
  }
  await audit({ id: userId }, "profile.update", "user", userId, changes);
  afterAccountChange(userId); // Chat display name follows the profile.
  return { ok: true as const };
}

// ---------------- Notification preferences ----------------

export async function getPrefs(userId: string): Promise<NotificationPrefs> {
  const [u] = await db
    .select({ prefs: schema.users.prefs })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  return readPrefs(u?.prefs);
}

export async function savePrefs(userId: string, prefs: NotificationPrefs) {
  await db.update(schema.users).set({ prefs }).where(eq(schema.users.id, userId));
  await audit({ id: userId }, "profile.prefs", "user", userId, prefs);
  return prefs;
}

// ---------------- Avatar ----------------

const avatarKey = (userId: string) => `avatars/${userId}.webp`;

/** Square 256 px WebP from any uploaded photo (EXIF rotation applied, metadata dropped). */
export async function saveAvatar(userId: string, bytes: Uint8Array) {
  const webp = await sharp(bytes)
    .rotate()
    .resize(256, 256, { fit: "cover", position: "attention" })
    .webp({ quality: 82 })
    .toBuffer();
  await writeStoredFile(avatarKey(userId), webp);
  // The version in the URL makes browsers fetch the new photo at once.
  const image = `/files/avatar/${userId}?v=${Date.now().toString(36)}`;
  await db.update(schema.users).set({ image }).where(eq(schema.users.id, userId));
  await audit({ id: userId }, "profile.avatar", "user", userId, {});
  afterAccountChange(userId);
  return image;
}

export const readAvatar = (userId: string) => readStoredFile(avatarKey(userId));

export async function removeAvatar(userId: string) {
  await removeFiles([avatarKey(userId)]);
  await db.update(schema.users).set({ image: null }).where(eq(schema.users.id, userId));
  await audit({ id: userId }, "profile.avatar_remove", "user", userId, {});
  return { ok: true as const };
}

/** A system avatar instead of a photo: the uploaded file goes, the image points at the preset. */
export async function setAvatarPreset(userId: string, preset: AvatarPreset) {
  await removeFiles([avatarKey(userId)]);
  const image = `avatar:${preset}`;
  await db.update(schema.users).set({ image }).where(eq(schema.users.id, userId));
  await audit({ id: userId }, "profile.avatar_preset", "user", userId, { preset });
  return { image };
}

// ---------------- Staff: own reviews ----------------

export async function myPerformance(userId: string, scope: string | null) {
  const { sla } = await loadRules(db);
  const deadline = sql`make_interval(hours => case when r.urgency = 'high'
    then ${sla.high}::int else ${sla.normal}::int end)`;
  const month = sql`date_trunc('month', now() at time zone ${TZ}) at time zone ${TZ}`;
  const mine = sql`r.reviewed_by = ${userId} and r.deleted_at is null and r.reviewed_at is not null`;
  const inScope = scope ? sql`g.path <@ ${scope}::ltree` : sql`true`;
  const [[totals], weekly, [queue]] = await Promise.all([
    rows<{
      mReviewed: number;
      mAccepted: number;
      mRejected: number;
      reviewed: number;
      accepted: number;
      rejected: number;
      median: number | null;
      onTime: number;
    }>(sql`
      select count(*) filter (where r.reviewed_at >= ${month})::int as "mReviewed",
        count(*) filter (where r.reviewed_at >= ${month} and r.status = 'accepted')::int as "mAccepted",
        count(*) filter (where r.reviewed_at >= ${month} and r.status = 'rejected')::int as "mRejected",
        count(*)::int as reviewed,
        count(*) filter (where r.status = 'accepted')::int as accepted,
        count(*) filter (where r.status = 'rejected')::int as rejected,
        (percentile_cont(0.5) within group (order by extract(epoch from r.reviewed_at - r.created_at) / 3600))::float as median,
        count(*) filter (where r.reviewed_at <= r.created_at + ${deadline})::int as "onTime"
      from ${schema.reports} r where ${mine}`),
    rows<{ weekStart: string; count: number }>(sql`
      select to_char(w, 'YYYY-MM-DD') as "weekStart",
        (select count(*)::int from ${schema.reports} r where ${mine}
          and r.reviewed_at >= w::timestamp at time zone ${TZ}
          and r.reviewed_at < (w + interval '7 days')::timestamp at time zone ${TZ}) as count
      from generate_series(date_trunc('week', now() at time zone ${TZ})::date - 77,
        date_trunc('week', now() at time zone ${TZ})::date, interval '7 days') w
      order by w`),
    rows<{ waiting: number; late: number; urgent: number }>(sql`
      select count(*)::int as waiting,
        count(*) filter (where r.created_at < now() - ${deadline})::int as late,
        count(*) filter (where r.urgency = 'high')::int as urgent
      from ${schema.reports} r join ${schema.regions} g on g.code = r.region_code
      where r.deleted_at is null and r.status = 'submitted' and ${inScope}`),
  ]);
  const t = totals ?? {
    mReviewed: 0,
    mAccepted: 0,
    mRejected: 0,
    reviewed: 0,
    accepted: 0,
    rejected: 0,
    median: null,
    onTime: 0,
  };
  return {
    month: { reviewed: t.mReviewed, accepted: t.mAccepted, rejected: t.mRejected },
    all: { reviewed: t.reviewed, accepted: t.accepted, rejected: t.rejected },
    medianHours: t.median === null ? null : Math.round(Number(t.median) * 10) / 10,
    onTimeRate: t.reviewed ? Math.round((t.onTime / t.reviewed) * 100) : null,
    weekly,
    queue: queue ?? { waiting: 0, late: 0, urgent: 0 },
  };
}

// ---------------- Pelapor: own reports ----------------

export async function myReports(userId: string) {
  const [[t], [rank]] = await Promise.all([
    rows<{
      total: number;
      accepted: number;
      rejected: number;
      waiting: number;
      urgent: number;
      thisMonth: number;
    }>(sql`
      select count(*)::int as total,
        count(*) filter (where status = 'accepted')::int as accepted,
        count(*) filter (where status = 'rejected')::int as rejected,
        count(*) filter (where status = 'submitted')::int as waiting,
        count(*) filter (where urgency = 'high')::int as urgent,
        count(*) filter (where created_at >= date_trunc('month', now() at time zone ${TZ}) at time zone ${TZ})::int as "thisMonth"
      from ${schema.reports} where reporter_id = ${userId} and deleted_at is null`),
    // Rank among pelapor of the same city by accepted reports.
    rows<{ rank: number | null; of: number }>(sql`
      with me as (select left(coalesce(region_code, '31'), 5) as city from ${schema.users} where id = ${userId}),
      scores as (
        select u.id, count(r.id) filter (where r.status = 'accepted') as accepted
        from ${schema.users} u cross join me
        left join ${schema.reports} r on r.reporter_id = u.id and r.deleted_at is null
        where u.role = 'member' and u.deleted_at is null and left(coalesce(u.region_code, '31'), 5) = me.city
        group by u.id
      ),
      ranked as (select id, accepted, rank() over (order by accepted desc)::int as rank from scores)
      select (select rank from ranked where id = ${userId} and accepted > 0) as rank,
        (select count(*)::int from scores) as of`),
  ]);
  return {
    ...(t ?? { total: 0, accepted: 0, rejected: 0, waiting: 0, urgent: 0, thisMonth: 0 }),
    rank: rank?.rank ?? null,
    rankOf: rank?.of ?? 0,
  };
}

// ---------------- Activity ----------------

const EVENT_TEXT: Record<string, string> = {
  created: "Membuat laporan",
  comment: "Berkomentar di laporan",
  status_changed: "Meninjau laporan",
  assigned: "Menandai pelapor di laporan",
  unassigned: "Melepas tanda pelapor di laporan",
};

/** Own actions newest first: report work (events) and account/system actions (audit log). */
export async function myActivity(userId: string, isStaff: boolean, page: number, pageSize: number) {
  const reportUrl = isStaff ? "/admin/reports/" : "/reports/";
  const all = sql`
    select e.created_at as at, 'report.' || e.type as kind, r.code || ' · ' || r.title as title,
      case when e.type = 'status_changed' then
        case e.to_status when 'accepted' then 'Diterima' when 'rejected' then 'Ditolak' else 'Dibuka lagi' end
        || coalesce(': ' || left(e.body, 140), '')
      when e.type = 'comment' then left(e.body, 160) end as detail,
      ${reportUrl} || r.code as url
    from ${schema.reportEvents} e join ${schema.reports} r on r.id = e.report_id
    where e.actor_id = ${userId} and r.deleted_at is null
    union all
    select l.created_at as at, l.action as kind, l.action as title,
      case when l.action = 'auth.sign_in' and l.ip is not null then 'IP ' || l.ip end as detail,
      null as url
    from ${schema.auditLogs} l
    where l.actor_id = ${userId} and l.action not like 'profile.prefs'`;
  const [items, [count]] = await Promise.all([
    rows<{ at: string; kind: string; title: string; detail: string | null; url: string | null }>(
      sql`select * from (${all}) a order by at desc limit ${pageSize} offset ${(page - 1) * pageSize}`,
    ),
    rows<{ n: number }>(sql`select count(*)::int as n from (${all}) a`),
  ]);
  return {
    items: items.map((i) => ({
      ...i,
      at: new Date(i.at),
      title: i.kind.startsWith("report.")
        ? `${EVENT_TEXT[i.kind.slice(7)] ?? "Aktivitas laporan"} ${i.title}`
        : (AUDIT_ACTION_LABEL[i.kind] ?? i.kind),
    })),
    total: count?.n ?? 0,
    page,
    pageSize,
  };
}

// ---------------- Security ----------------

/** "Chrome di macOS" from a user agent (rough, for people). */
export function deviceName(ua: string | null) {
  if (!ua) return null;
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Peramban";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "perangkat lain";
  return `${browser} di ${os}`;
}

export async function mySecurity(userId: string) {
  const [[u], [pw], [sessions], logins] = await Promise.all([
    db
      .select({ twoFactor: schema.users.twoFactorEnabled })
      .from(schema.users)
      .where(eq(schema.users.id, userId)),
    rows<{ changed: string | null; has: boolean }>(sql`
      select greatest(
          (select max(created_at) from ${schema.auditLogs} where actor_id = ${userId}
            and action in ('auth.password_change', 'auth.password_reset')),
          (select max(updated_at) from ${schema.accounts} where user_id = ${userId} and provider_id = 'credential' and password is not null)
        ) as changed,
        exists (select 1 from ${schema.accounts} where user_id = ${userId} and provider_id = 'credential' and password is not null) as has`),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.sessions)
      .where(and(eq(schema.sessions.userId, userId), gt(schema.sessions.expiresAt, new Date()))),
    rows<{ at: string; ip: string | null; ua: string | null }>(sql`
      select created_at as at, ip, user_agent as ua from ${schema.auditLogs}
      where actor_id = ${userId} and action = 'auth.sign_in' order by created_at desc limit 10`),
  ]);
  return {
    twoFactor: !!u?.twoFactor,
    passwordChangedAt: pw?.changed ? new Date(pw.changed) : null,
    hasPassword: !!pw?.has,
    activeSessions: sessions?.n ?? 0,
    logins: logins.map((l) => ({ at: new Date(l.at), ip: l.ip, device: deviceName(l.ua) })),
  };
}
