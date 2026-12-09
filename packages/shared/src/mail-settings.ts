// Outgoing email (SMTP server and sender), configured by the superadmin under Pengaturan › Email.
import { z } from "zod";

export const MAIL_SETTING = "mail";

/** starttls: port 587 upgrades to TLS. ssl: TLS from the start (465). none: plain (local catcher). */
export const mailSecurity = z.enum(["starttls", "ssl", "none"]);
export type MailSecurity = z.infer<typeof mailSecurity>;

export const mailSettingsView = z.object({
  /** Use the SMTP server below; off means the server's SMTP_URL and MAIL_FROM are used. */
  enabled: z.boolean(),
  host: z.string(),
  port: z.number(),
  security: mailSecurity,
  username: z.string(),
  /** A password is stored (never sent back). */
  hasPassword: z.boolean(),
  fromName: z.string(),
  fromAddress: z.string(),
  /** What the server falls back to: SMTP host from SMTP_URL (no credentials) and MAIL_FROM. */
  env: z.object({ smtpHost: z.string().nullable(), from: z.string().nullable() }),
});
export type MailSettingsView = z.infer<typeof mailSettingsView>;

export const mailSettingsInput = z.object({
  enabled: z.boolean(),
  host: z.string().trim().max(200),
  port: z.number().int().min(1).max(65535),
  security: mailSecurity,
  username: z.string().trim().max(200),
  /** A new password; omitted keeps the stored one, "" removes it. */
  password: z.string().max(500).optional(),
  fromName: z.string().trim().max(100),
  fromAddress: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]),
});

export const mailTestInput = z.object({ to: z.string().trim().toLowerCase().email().max(200) });
