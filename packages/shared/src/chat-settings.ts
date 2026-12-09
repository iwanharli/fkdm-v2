// Matrix chat (Synapse homeserver and FKDM Web Chat client), configured by the superadmin under
// Pengaturan › Chat. Secrets are stored encrypted and never sent back, except the hash key on
// an explicit (audited) reveal, because it must also be put in the chat client's config.
import { z } from "zod";

export const CHAT_SETTING = "chat";

const url = z.union([z.literal(""), z.string().trim().url().max(300)]);

export const chatSettingsView = z.object({
  /** Use the settings below; off means MATRIX_* from the server environment are used. */
  enabled: z.boolean(),
  serverUrl: z.string(),
  serverName: z.string(),
  clientUrl: z.string(),
  hasAdminToken: z.boolean(),
  hasHashKey: z.boolean(),
  hasDbUrl: z.boolean(),
  /** Where the chat runs from now: these settings, the environment, or nowhere (chat off). */
  source: z.enum(["settings", "env", "none"]),
  /** A background job started from this page (rooms or admin handover), while it runs and after. */
  job: z
    .object({
      kind: z.enum(["rooms", "handover"]),
      running: z.boolean(),
      done: z.number(),
      total: z.number(),
      message: z.string(),
      at: z.string(),
    })
    .nullable(),
});
export type ChatSettingsView = z.infer<typeof chatSettingsView>;

export const chatSettingsInput = z.object({
  enabled: z.boolean(),
  serverUrl: url,
  serverName: z.string().trim().max(200),
  clientUrl: url,
  /** New secrets: omitted keeps the stored one, "" removes it. */
  adminToken: z.string().trim().max(500).optional(),
  hashKey: z.string().trim().max(500).optional(),
  dbUrl: z.string().trim().max(500).optional(),
});

export const chatTestOutput = z.object({
  ok: z.boolean(),
  message: z.string(),
  /** The account behind the admin token, and whether it is a server admin. */
  admin: z.object({ userId: z.string(), isAdmin: z.boolean() }).nullable(),
  version: z.string().nullable(),
  rooms: z.object({ regions: z.number(), existing: z.number() }).nullable(),
  /** Unread counts can be read from the homeserver database. */
  db: z.boolean().nullable(),
  client: z.boolean().nullable(),
});

export const chatHandoverInput = z.object({
  userId: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^@[a-z0-9._=\-/]+:[^\s]+$/, "Gunakan ID Matrix lengkap, misalnya @admin-baru:server"),
});
