import { loadMailSettings, mailTransportOf, schema } from "@fkdm/db";
import { type EmailJob, emailJob } from "@fkdm/shared";
import { eq } from "drizzle-orm";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "../db.ts";
import { renderEmail } from "./templates.ts";

// The SMTP server comes from Pengaturan › Email when the superadmin switched it on, else from
// SMTP_URL / MAIL_FROM (e.g. smtp://user:pass@host:587). Neither: emails are only logged, which
// keeps local development working without a mail server. Re-read at most once a minute.
let cached: {
  at: number;
  key: string;
  transporter: Transporter;
  from: string;
  logOnly: boolean;
} | null = null;
async function mailer() {
  if (cached && Date.now() - cached.at < 60_000) return cached;
  const t = mailTransportOf(await loadMailSettings(db));
  const key = JSON.stringify(t);
  if (cached?.key === key) {
    cached.at = Date.now();
    return cached;
  }
  cached?.transporter.close();
  cached = {
    at: Date.now(),
    key,
    transporter: t.transport
      ? nodemailer.createTransport(t.transport as Parameters<typeof nodemailer.createTransport>[0])
      : nodemailer.createTransport({ jsonTransport: true }),
    from: t.from,
    logOnly: !t.transport,
  };
  return cached;
}

/** Validates, renders and sends one email job; throws so BullMQ retries on failure. */
export async function sendEmailJob(data: unknown) {
  const job: EmailJob = emailJob.parse(data);
  const mail = renderEmail(job);
  const m = await mailer();
  const info = await m.transporter.sendMail({ from: m.from, to: job.to, ...mail });
  if (m.logOnly) console.log(`[email not sent: no SMTP server set] ${job.template} → ${job.to}`);
  if (job.deliveryId)
    await setDelivery(job.deliveryId, {
      status: "sent",
      providerMessageId: info.messageId ?? null,
      sentAt: new Date(),
      error: null,
    });
  return { messageId: info.messageId };
}

/** Records an email that will not be retried any more. */
export async function emailFailedForGood(data: unknown, error: string) {
  const parsed = emailJob.safeParse(data);
  if (parsed.success && parsed.data.deliveryId)
    await setDelivery(parsed.data.deliveryId, { status: "failed", error: error.slice(0, 500) });
}

function setDelivery(
  id: string,
  values: Partial<typeof schema.notificationDeliveries.$inferInsert>,
) {
  return db
    .update(schema.notificationDeliveries)
    .set(values)
    .where(eq(schema.notificationDeliveries.id, id));
}
