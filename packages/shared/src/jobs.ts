// Background jobs handed from the API to the worker over BullMQ (Redis).
import { z } from "zod";

/** One queue for all jobs; the job name says what to do. */
export const JOB_QUEUE = "default";

/** Every email job: the recipient, and the delivery row to update when it is tied to a notification. */
const base = { to: z.email(), deliveryId: z.uuid().optional() };

/** Emails the worker can send. Each carries only what its template shows. */
export const emailJob = z.discriminatedUnion("template", [
  z.object({
    template: z.literal("reset-password"),
    ...base,
    data: z.object({
      name: z.string(),
      /** Page on the web app that finishes the reset, with the one-time token. */
      url: z.url(),
      expiresInMinutes: z.number().int().positive(),
    }),
  }),
  z.object({
    template: z.literal("password-changed"),
    ...base,
    data: z.object({
      name: z.string(),
      /** When it changed, already formatted for people (WIB). */
      at: z.string(),
      /** "reset" (via email link) or "change" (signed in, knowing the old one). */
      how: z.enum(["reset", "change"]),
    }),
  }),
  z.object({
    /** To the new address: the link that confirms an email change. */
    template: z.literal("email-change-verify"),
    ...base,
    data: z.object({
      name: z.string(),
      /** The address being confirmed (the recipient). */
      newEmail: z.string(),
      /** Page on the web app that confirms the change, with the one-time token. */
      url: z.url(),
      expiresInHours: z.number().int().positive(),
      /** "verify": proving the account's current email; "change": moving to a new one. */
      kind: z.enum(["change", "verify"]).default("change"),
    }),
  }),
  z.object({
    /** To the old address once the change is confirmed. */
    template: z.literal("email-changed"),
    ...base,
    data: z.object({
      name: z.string(),
      newEmail: z.string(),
      /** When it changed, already formatted for people (WIB). */
      at: z.string(),
    }),
  }),
  z.object({
    /** To staff: a new high-urgency report in their region. */
    template: z.literal("report-urgent"),
    ...base,
    data: z.object({
      name: z.string(),
      code: z.string(),
      title: z.string(),
      region: z.string(),
      category: z.string().nullable(),
      reporter: z.string(),
      /** Already formatted for people (WIB). */
      at: z.string(),
      url: z.url(),
    }),
  }),
  z.object({
    /** To pemantau every morning: yesterday in their region, what waits, what spikes. */
    template: z.literal("daily-summary"),
    ...base,
    data: z.object({
      name: z.string(),
      region: z.string(),
      /** Already formatted for people, e.g. "Selasa, 8 Desember 2026". */
      date: z.string(),
      incoming: z.number(),
      urgent: z.number(),
      accepted: z.number(),
      rejected: z.number(),
      waiting: z.number(),
      late: z.number(),
      topFields: z.array(z.object({ name: z.string(), count: z.number() })),
      spikes: z.array(z.string()),
      url: z.url(),
    }),
  }),
  z.object({
    /** To the reporter: their report was accepted or rejected. */
    template: z.literal("report-reviewed"),
    ...base,
    data: z.object({
      name: z.string(),
      code: z.string(),
      title: z.string(),
      decision: z.enum(["accepted", "rejected"]),
      note: z.string().nullable(),
      url: z.url(),
    }),
  }),
]);

export type EmailJob = z.infer<typeof emailJob>;
