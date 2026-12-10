// Cloudflare Turnstile (bot check on sign-in and forgotten password) and Sentry (error
// reports), configured by the superadmin under Pengaturan sistem. The Turnstile secret is stored
// encrypted and never sent back; site key and Sentry DSN are public by design.
import { z } from "zod";

export const TURNSTILE_SETTING = "turnstile";
export const SENTRY_SETTING = "sentry";

const source = z.enum(["settings", "env", "none"]);

export const turnstileSettingsView = z.object({
  enabled: z.boolean(),
  siteKey: z.string(),
  hasSecret: z.boolean(),
  /** Where the check runs from now: these settings, the environment, or nowhere (off). */
  source,
});
export type TurnstileSettingsView = z.infer<typeof turnstileSettingsView>;

export const turnstileSettingsInput = z.object({
  enabled: z.boolean(),
  siteKey: z.string().trim().max(100),
  /** A new secret; omitted keeps the stored one, "" removes it. */
  secretKey: z.string().trim().max(200).optional(),
});

export const sentrySettingsView = z.object({
  enabled: z.boolean(),
  dsn: z.string(),
  environment: z.string(),
  source,
});
export type SentrySettingsView = z.infer<typeof sentrySettingsView>;

export const sentrySettingsInput = z.object({
  enabled: z.boolean(),
  dsn: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .max(300)
      .regex(/^https:\/\/[^@\s]+@[^/\s]+\/\d+$/, "DSN Sentry berbentuk https://kunci@host/angka"),
  ]),
  environment: z.string().trim().max(40),
});

/** A bot check token sent with sign-in and forgotten-password requests. */
export const turnstileToken = z.string().max(2048).optional();
