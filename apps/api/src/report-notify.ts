// Who hears about a report, and how. In-app notifications are written in the report's own
// transaction; emails are queued after it commits (a rolled-back report sends nothing).
import { schema } from "@fkdm/db";
import { type EmailJob, HIDDEN_REPORTER, readPrefs } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import type { db } from "./db.ts";
import { sendEmail } from "./queue.ts";
import { rows } from "./sql.ts";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";
/** Extra addresses for urgent reports (v1's email alert list), e.g. a duty inbox. */
export const URGENT_EMAILS_SETTING = "notifications.urgentEmails";

const wib = (d: Date) =>
  `${d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} WIB`;

/** Emails to queue once the transaction has committed. */
export type Outbox = EmailJob[];

export async function sendOutbox(outbox: Outbox) {
  for (const job of outbox) {
    await sendEmail(job).catch((err) => console.error("queueing email failed", job.template, err));
  }
}

type Recipient = { id: string; name: string; email: string; role: string; prefs: unknown };

/**
 * Active staff whose region covers the report's region (no region = all of Jakarta).
 * The reporter is left out, should they also be staff.
 */
async function staffFor(tx: Tx, regionCode: string, reporterId: string) {
  return rows<Recipient>(
    sql`select u.id, u.name, u.email, u.role, u.prefs from ${schema.users} u
      where u.role in ('admin', 'superadmin', 'viewer') and u.status = 'active'
        and u.deleted_at is null and u.id <> ${reporterId}
        and (u.region_code is null or ${regionCode} like u.region_code || '%')`,
    tx,
  );
}

async function urgentExtraEmails(tx: Tx): Promise<string[]> {
  const [row] = await rows<{ value: unknown }>(
    sql`select value from ${schema.settings} where key = ${URGENT_EMAILS_SETTING}`,
    tx,
  );
  const list = Array.isArray(row?.value) ? row.value : [];
  return list.filter((v): v is string => typeof v === "string" && /^[^@\s]+@[^@\s]+$/.test(v));
}

/** Email deliveries tied to notifications, so the worker can record the outcome. */
async function deliveries(tx: Tx, notificationIds: string[]) {
  if (!notificationIds.length) return [];
  return tx
    .insert(schema.notificationDeliveries)
    .values(
      notificationIds.map((notificationId) => ({ notificationId, channel: "email" as const })),
    )
    .returning({
      id: schema.notificationDeliveries.id,
      notificationId: schema.notificationDeliveries.notificationId,
    });
}

export async function notifyReportCreated(
  tx: Tx,
  report: {
    id: string;
    code: string;
    title: string;
    regionCode: string;
    urgency: "normal" | "high";
    reporterId: string;
  },
): Promise<Outbox> {
  const urgent = report.urgency === "high";
  // No notice for the reporter: the success screen already confirms the report.
  const staff = await staffFor(tx, report.regionCode, report.reporterId);
  if (!staff.length && !urgent) return [];
  const created = staff.length
    ? await tx
        .insert(schema.notifications)
        .values(
          staff.map((u) => ({
            userId: u.id,
            type: urgent ? "report_urgent" : "report_new",
            title: urgent ? `Laporan mendesak: ${report.title}` : `Laporan baru: ${report.title}`,
            body: `${report.code} menunggu tinjauan.`,
            url: `/admin/reports/${report.code}`,
            data: { code: report.code, urgency: report.urgency },
          })),
        )
        .returning({ id: schema.notifications.id, userId: schema.notifications.userId })
    : [];
  if (!urgent) return [];

  // Urgent: email the staff who can act on it (not viewers), plus the configured duty inboxes.
  const [details] = await rows<{
    region: string;
    category: string | null;
    reporter: string;
    createdAt: string;
  }>(
    sql`select (select string_agg(g.name, ' › ' order by length(g.code)) from ${schema.regions} g
          where length(g.code) > 2 and r.region_code like g.code || '%') as region,
        c.name as category, r.created_at as "createdAt",
        -- Urgent mail goes to every admin of the region: a sensitive report's sender stays hidden.
        case when r.sensitive then ${HIDDEN_REPORTER} else u.name end as reporter
      from ${schema.reports} r join ${schema.users} u on u.id = r.reporter_id
      left join ${schema.categories} c on c.id = r.category_id where r.id = ${report.id}`,
    tx,
  );
  const data = {
    code: report.code,
    title: report.title,
    region: (details?.region ?? report.regionCode).replace(
      /Kota Administrasi |Kabupaten Administrasi /g,
      "",
    ),
    category: details?.category ?? null,
    reporter: details?.reporter ?? "-",
    at: wib(details ? new Date(details.createdAt) : new Date()),
    url: `${WEB_URL}/admin/reports/${report.code}`,
  };
  // Email only to those who did not turn urgent emails off (the in-app notice always stays).
  const reviewers = staff.filter((u) => u.role !== "viewer" && readPrefs(u.prefs).emailUrgent);
  const byUser = new Map(created.map((n) => [n.userId, n.id]));
  const rowsOut = await deliveries(
    tx,
    reviewers.map((u) => byUser.get(u.id)).filter((id): id is string => !!id),
  );
  const deliveryByNotification = new Map(rowsOut.map((d) => [d.notificationId, d.id]));
  const outbox: Outbox = reviewers.map((u) => ({
    template: "report-urgent",
    to: u.email,
    deliveryId: deliveryByNotification.get(byUser.get(u.id) ?? ""),
    data: { ...data, name: u.name },
  }));
  const known = new Set(reviewers.map((u) => u.email.toLowerCase()));
  for (const email of await urgentExtraEmails(tx)) {
    if (!known.has(email.toLowerCase())) {
      outbox.push({
        template: "report-urgent",
        to: email,
        data: { ...data, name: "Petugas FKDM" },
      });
    }
  }
  return outbox;
}

export async function notifyReportReviewed(
  tx: Tx,
  report: { code: string; title: string; reporterId: string },
  decision: "accepted" | "rejected",
  note: string | null,
): Promise<Outbox> {
  const label = decision === "accepted" ? "diterima" : "ditolak";
  const [n] = await tx
    .insert(schema.notifications)
    .values({
      userId: report.reporterId,
      type: "report_reviewed",
      title: `Laporan ${report.code} ${label}`,
      body: note,
      url: `/reports/${report.code}`,
      data: { code: report.code, status: decision },
    })
    .returning({ id: schema.notifications.id });
  const [reporter] = await rows<{ name: string; email: string; prefs: unknown }>(
    sql`select name, email, prefs from ${schema.users} where id = ${report.reporterId} and deleted_at is null`,
    tx,
  );
  if (!n || !reporter || !readPrefs(reporter.prefs).emailReviewed) return [];
  const [delivery] = await deliveries(tx, [n.id]);
  return [
    {
      template: "report-reviewed",
      to: reporter.email,
      deliveryId: delivery?.id,
      data: {
        name: reporter.name,
        code: report.code,
        title: report.title,
        decision,
        note,
        url: `${WEB_URL}/reports/${report.code}`,
      },
    },
  ];
}
