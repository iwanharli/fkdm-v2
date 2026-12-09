// Sign in with Google, configured by the superadmin under Pengaturan sistem › Login Google. The
// client secret is stored encrypted and never sent back.
import { z } from "zod";

export const GOOGLE_SETTING = "google";

export const googleSettingsView = z.object({
  /** Use the client below; off means GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET from the server. */
  enabled: z.boolean(),
  clientId: z.string(),
  hasSecret: z.boolean(),
  /** Where Google sign-in runs from now: these settings, the environment, or nowhere (off). */
  source: z.enum(["settings", "env", "none"]),
  /** To paste into the Google Cloud client: Authorized JavaScript origin and redirect URI. */
  origin: z.string(),
  redirectUri: z.string(),
});
export type GoogleSettingsView = z.infer<typeof googleSettingsView>;

export const googleSettingsInput = z.object({
  enabled: z.boolean(),
  clientId: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .max(200)
      .regex(/\.apps\.googleusercontent\.com$/, "Client ID berakhiran .apps.googleusercontent.com"),
  ]),
  /** A new secret; omitted keeps the stored one, "" removes it. */
  clientSecret: z.string().trim().max(200).optional(),
});

export const googleTestOutput = z.object({ ok: z.boolean(), message: z.string() });
