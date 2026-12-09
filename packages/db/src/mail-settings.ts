// Outgoing email settings in the `settings` table, read by the API (settings page, test) and
// the worker (every email). The SMTP password is encrypted like the AI key (ai-settings.ts).
import { MAIL_SETTING, type MailSecurity } from "@fkdm/shared";
import { eq } from "drizzle-orm";
import { decryptSecret } from "./ai-settings.ts";
import type { Db } from "./index.ts";
import * as schema from "./schema/index.ts";

export type StoredMail = {
  enabled: boolean;
  host: string;
  port: number;
  security: MailSecurity;
  username: string;
  /** base64(iv | tag | ciphertext) */
  passwordEnc: string | null;
  fromName: string;
  fromAddress: string;
};

const DEFAULTS: StoredMail = {
  enabled: false,
  host: "",
  port: 587,
  security: "starttls",
  username: "",
  passwordEnc: null,
  fromName: "FKDM Jakarta",
  fromAddress: "",
};

export async function loadMailSettings(db: Db): Promise<StoredMail> {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, MAIL_SETTING));
  return { ...DEFAULTS, ...(row?.value as Partial<StoredMail> | undefined) };
}

export async function saveMailSettings(db: Db, value: StoredMail) {
  await db
    .insert(schema.settings)
    .values({ key: MAIL_SETTING, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

/** nodemailer transport options (an SMTP URL or an options object) and the From header. */
export type MailTransport = {
  transport: string | Record<string, unknown> | null;
  from: string;
  source: "settings" | "env" | "none";
};

const DEFAULT_FROM = "FKDM Jakarta <no-reply@localhost>";

/**
 * The SMTP server to send through: the superadmin's settings when switched on and complete,
 * else SMTP_URL and MAIL_FROM from the environment, else none (emails are only logged).
 */
export function mailTransportOf(s: StoredMail): MailTransport {
  const envFrom = process.env.MAIL_FROM || DEFAULT_FROM;
  if (s.enabled && s.host) {
    const pass = s.passwordEnc ? decryptSecret(s.passwordEnc) : null;
    const address = s.fromAddress || s.username;
    const from = address
      ? `${s.fromName.replace(/[<>"]/g, "") || "FKDM Jakarta"} <${address}>`
      : envFrom;
    return {
      transport: {
        host: s.host,
        port: s.port,
        secure: s.security === "ssl",
        requireTLS: s.security === "starttls",
        ignoreTLS: s.security === "none",
        ...(s.username ? { auth: { user: s.username, pass: pass ?? "" } } : {}),
        connectionTimeout: 15_000,
        greetingTimeout: 15_000,
      },
      from,
      source: "settings",
    };
  }
  if (process.env.SMTP_URL)
    return { transport: process.env.SMTP_URL, from: envFrom, source: "env" };
  return { transport: null, from: envFrom, source: "none" };
}

/** Host of SMTP_URL without credentials, for the settings page. */
export function envSmtpHost(): string | null {
  const url = process.env.SMTP_URL;
  if (!url) return null;
  try {
    const u = new URL(url);
    return `${u.hostname}${u.port ? `:${u.port}` : ""}`;
  } catch {
    return "SMTP_URL";
  }
}
