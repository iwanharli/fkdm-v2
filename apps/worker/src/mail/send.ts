import { type EmailJob, emailJob } from "@fkdm/shared";
import nodemailer from "nodemailer";
import { renderEmail } from "./templates.ts";

// SMTP_URL e.g. smtp://user:pass@host:587 (STARTTLS) or smtps://…:465. Unset: emails are only
// logged, which keeps local development working without a mail server.
const transport = process.env.SMTP_URL
  ? nodemailer.createTransport(process.env.SMTP_URL)
  : nodemailer.createTransport({ jsonTransport: true });
const FROM = process.env.MAIL_FROM ?? "FKDM Jakarta <no-reply@localhost>";

/** Validates, renders and sends one email job; throws so BullMQ retries on failure. */
export async function sendEmailJob(data: unknown) {
  const job: EmailJob = emailJob.parse(data);
  const mail = renderEmail(job);
  const info = await transport.sendMail({ from: FROM, to: job.to, ...mail });
  if (!process.env.SMTP_URL)
    console.log(`[email not sent: SMTP_URL unset] ${job.template} → ${job.to}`);
  return { messageId: info.messageId };
}
