// Street names for the report form (LocationIQ), configured by the superadmin under Pengaturan.
import { z } from "zod";

export const GEOCODE_SETTING = "geocode";

export const geocodeSettingsView = z.object({
  enabled: z.boolean(),
  /** A key is stored in the settings; its last 4 characters. */
  hasKey: z.boolean(),
  keyTail: z.string().nullable(),
  /** No stored key, but LOCATIONIQ_KEY is set on the server and used. */
  envKey: z.boolean(),
  /** Since midnight WIB, in this API process. */
  today: z.object({
    /** Answered by LocationIQ. */
    lookups: z.number(),
    /** Answered from the cache, no quota spent. */
    cached: z.number(),
    /** Not answered by LocationIQ (off, no key, quota, error): the form used Mapbox. */
    fallbacks: z.number(),
  }),
  /** LocationIQ said the quota is spent: no calls until this time (ISO). */
  pausedUntil: z.string().nullable(),
});
export type GeocodeSettingsView = z.infer<typeof geocodeSettingsView>;

export const geocodeSettingsInput = z.object({
  enabled: z.boolean(),
  /** A new key; omitted keeps the stored one, "" removes it. */
  apiKey: z.string().trim().max(200).optional(),
});
