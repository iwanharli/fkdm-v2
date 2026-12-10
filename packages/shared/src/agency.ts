// Agencies (instansi) and their weekly briefs. Briefs are read in the panel and printed by hand:
// nothing is sent to an agency automatically.
import { z } from "zod";
import { reportStatuses } from "./enums.ts";

const text = (max: number) => z.string().trim().min(1).max(max);

export const agency = z.object({
  id: z.uuid(),
  name: z.string(),
  regionCode: z.string().nullable(),
  regionName: z.string(),
  duties: z.string().nullable(),
  isActive: z.boolean(),
  categoryIds: z.array(z.uuid()),
});
export type Agency = z.infer<typeof agency>;

export const agencyInput = z.object({
  id: z.uuid().optional(),
  name: text(120),
  regionCode: z
    .string()
    .regex(/^\d{2}(\.\d{2}){0,2}(\.\d{4})?$/, "Kode wilayah tidak valid")
    .nullable(),
  duties: z.string().trim().max(500).nullable(),
  isActive: z.boolean(),
  categoryIds: z.array(z.uuid()).min(1, "Pilih minimal satu kategori").max(100),
});

/** A place where reports kept coming back: three or more nearby reports over two or more weeks. */
export const hotspot = z.object({
  lat: z.number(),
  lng: z.number(),
  place: z.string(),
  count: z.number(),
  weeks: z.number(),
  field: z.string().nullable(),
  codes: z.array(z.string()),
  lastAt: z.string(),
});
export type Hotspot = z.infer<typeof hotspot>;

/** The numbers a brief is written from; computed by the worker, never by the AI. */
export const agencyFacts = z.object({
  scope: z.string(),
  categories: z.array(z.string()),
  total: z.number(),
  previousTotal: z.number(),
  /** Weekly average over the eight weeks before. */
  average: z.number(),
  urgent: z.number(),
  waiting: z.number(),
  topCategories: z.array(z.object({ name: z.string(), count: z.number() })),
  topPlaces: z.array(z.object({ name: z.string(), count: z.number() })),
  hotspots: z.array(hotspot),
  spikes: z.array(
    z.object({
      district: z.string(),
      field: z.string(),
      recent: z.number(),
      usual: z.number(),
      level: z.string(),
    }),
  ),
  urgentReports: z.array(
    z.object({
      code: z.string(),
      title: z.string(),
      place: z.string(),
      status: z.enum(reportStatuses),
      createdAt: z.string(),
    }),
  ),
});
export type AgencyFacts = z.infer<typeof agencyFacts>;

/** What the AI writes for an agency: the situation and up to three priorities with evidence. */
export const agencyAdvice = z.object({
  headline: text(220),
  situation: text(800),
  priorities: z
    .array(
      z.object({
        title: text(160),
        location: text(200),
        action: text(500),
        evidence: z.array(z.string()).max(8).default([]),
      }),
    )
    .min(1)
    .max(3),
});
export type AgencyAdvice = z.infer<typeof agencyAdvice>;

export const agencyBrief = z.object({
  weekStart: z.string(),
  weekEnd: z.string(),
  provider: z.string(),
  generatedAt: z.date(),
  facts: agencyFacts.nullable(),
  brief: agencyAdvice.nullable(),
});
export type AgencyBrief = z.infer<typeof agencyBrief>;

export const agencyBriefsInput = z.object({
  agencyId: z.uuid(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(26).default(6),
});

export const agencyBriefsList = z.object({
  items: z.array(agencyBrief),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});
