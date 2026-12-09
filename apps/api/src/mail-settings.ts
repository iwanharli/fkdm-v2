// Outgoing email settings (Pengaturan › Email, superadmin). The worker sends every email with
// these (packages/db mail-settings.ts); here they are read, saved and tested.
import {
  encryptSecret,
  envSmtpHost,
  loadMailSettings,
  mailTransportOf,
  type StoredMail,
  saveMailSettings,
} from "@fkdm/db";
import {
  MAIL_SETTING,
  type MailSettingsView,
  type mailSettingsInput,
  type mailTestInput,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import nodemailer from "nodemailer";
import { db } from "./db.ts";
import { type Actor, audit } from "./management.ts";
import { rateLimiter } from "./rate-limit.ts";

const testLimit = rateLimiter(10, 60 * 60_000);

const view = (s: StoredMail): MailSettingsView => ({
  enabled: s.enabled,
  host: s.host,
  port: s.port,
  security: s.security,
  username: s.username,
  hasPassword: !!s.passwordEnc,
  fromName: s.fromName,
  fromAddress: s.fromAddress,
  env: { smtpHost: envSmtpHost(), from: process.env.MAIL_FROM || null },
});

export const getMailSettings = async () => view(await loadMailSettings(db));

export async function saveMail(input: z.output<typeof mailSettingsInput>, actor: Actor) {
  if (input.enabled && !input.host)
    throw new ORPCError("BAD_REQUEST", { message: "Isi alamat server SMTP sebelum mengaktifkan." });
  const prev = await loadMailSettings(db);
  const next: StoredMail = {
    ...prev,
    enabled: input.enabled,
    host: input.host,
    port: input.port,
    security: input.security,
    username: input.username,
    fromName: input.fromName,
    fromAddress: input.fromAddress,
  };
  if (input.password !== undefined)
    next.passwordEnc = input.password ? encryptSecret(input.password) : null;
  await saveMailSettings(db, next);
  await audit(actor, "settings.mail", "setting", MAIL_SETTING, {
    enabled: next.enabled,
    host: next.host,
    port: next.port,
    security: next.security,
    fromAddress: next.fromAddress,
    passwordChanged: input.password !== undefined,
  });
  return view(next);
}

/** Sends a test email through the server in use (saved settings, else the environment). */
export async function testMail(input: z.output<typeof mailTestInput>, actor: Actor) {
  if (testLimit(actor.id))
    throw new ORPCError("TOO_MANY_REQUESTS", { message: "Terlalu banyak uji. Coba lagi nanti." });
  const t = mailTransportOf(await loadMailSettings(db));
  if (!t.transport)
    return { ok: false, message: "Belum ada server SMTP. Isi pengaturan lalu simpan." };
  const transporter = nodemailer.createTransport(
    t.transport as Parameters<typeof nodemailer.createTransport>[0],
  );
  try {
    await transporter.verify();
    await transporter.sendMail({
      from: t.from,
      to: input.to,
      subject: "Email uji FKDM Jakarta",
      text: "Email ini dikirim dari Pengaturan sistem › Server Email untuk memastikan server SMTP bekerja. Tidak perlu dibalas.",
    });
    await audit(actor, "settings.mail_test", "setting", MAIL_SETTING, { to: input.to, ok: true });
    const via = t.source === "settings" ? "pengaturan ini" : "SMTP_URL di server";
    return { ok: true, message: `Email uji terkirim ke ${input.to} lewat ${via}.` };
  } catch (e) {
    await audit(actor, "settings.mail_test", "setting", MAIL_SETTING, { to: input.to, ok: false });
    return { ok: false, message: `Gagal mengirim: ${(e as Error).message}` };
  } finally {
    transporter.close();
  }
}
