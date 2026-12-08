// Background jobs handed from the API to the worker over BullMQ (Redis).
import { z } from "zod";

/** One queue for all jobs; the job name says what to do. */
export const JOB_QUEUE = "default";

/** Emails the worker can send. Each carries only what its template shows. */
export const emailJob = z.discriminatedUnion("template", [
  z.object({
    template: z.literal("reset-password"),
    to: z.email(),
    data: z.object({
      name: z.string(),
      /** Page on the web app that finishes the reset, with the one-time token. */
      url: z.url(),
      expiresInMinutes: z.number().int().positive(),
    }),
  }),
  z.object({
    template: z.literal("password-changed"),
    to: z.email(),
    data: z.object({
      name: z.string(),
      /** When it changed, already formatted for people (WIB). */
      at: z.string(),
      /** "reset" (via email link) or "change" (signed in, knowing the old one). */
      how: z.enum(["reset", "change"]),
    }),
  }),
]);

export type EmailJob = z.infer<typeof emailJob>;
