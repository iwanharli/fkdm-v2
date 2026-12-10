// Issues: reports about the same matter, grouped by the worker and named by AI when available.
// The page lists them for the top bar's region and period.
import { z } from "zod";
import { reportStatuses, reportUrgencies } from "./enums.ts";

export const issueKinds = ["gangguan", "kegiatan", "rutin"] as const;
export const issueLevels = ["tinggi", "sedang", "rendah"] as const;

const regionCode = z.string().regex(/^\d{2}(\.\d{2}){0,2}(\.\d{4})?$/, "Kode wilayah tidak valid");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** The top bar's region and period, as on the other report pages. */
const period = {
  regionCode: regionCode.optional(),
  days: z.number().int().min(1).max(3660).nullable().default(null),
  from: isoDate.optional(),
  to: isoDate.optional(),
};

export const issuesListInput = z.object({
  ...period,
  kind: z.enum(issueKinds).default("gangguan"),
  q: z.string().trim().max(100).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(5).max(50).default(20),
});
export type IssuesListInput = z.input<typeof issuesListInput>;

export const issueCard = z.object({
  id: z.uuid(),
  title: z.string(),
  summary: z.string().nullable(),
  kind: z.enum(issueKinds),
  /** Only for problems (gangguan): from the number of reports and urgent ones in the period. */
  level: z.enum(issueLevels).nullable(),
  ai: z.boolean(),
  field: z.string().nullable(),
  fieldColor: z.string().nullable(),
  categories: z.array(z.string()),
  place: z.string().nullable(),
  actors: z.array(z.string()),
  aspects: z.array(z.string()),
  keywords: z.array(z.string()),
  /** Reports in the period, and in the issue overall. */
  count: z.number(),
  total: z.number(),
  urgent: z.number(),
  waiting: z.number(),
  accepted: z.number(),
  /** Median hours from report to decision, for decided reports in the period. */
  medianHours: z.number().nullable(),
  firstAt: z.date(),
  lastAt: z.date(),
  /** The issue began inside the period. */
  isNew: z.boolean(),
  /** Reports per slice of the period, oldest first (14 slices). */
  daily: z.array(z.number()),
});
export type IssueCard = z.infer<typeof issueCard>;

export const issuesList = z.object({
  items: z.array(issueCard),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  counts: z.object({ gangguan: z.number(), kegiatan: z.number(), rutin: z.number() }),
  /** The period's first and last day shown on the charts. */
  range: z.object({ from: z.string(), to: z.string() }),
});

export const issueReportsInput = z.object({ ...period, issueId: z.uuid() });
export const issueReport = z.object({
  code: z.string(),
  title: z.string(),
  place: z.string().nullable(),
  status: z.enum(reportStatuses),
  urgency: z.enum(reportUrgencies),
  createdAt: z.date(),
});

/** Level of a problem in the period: many reports or urgent ones raise it. */
export function issueLevel(count: number, urgent: number): (typeof issueLevels)[number] {
  if (urgent >= 2 || count >= 10) return "tinggi";
  if (urgent >= 1 || count >= 4) return "sedang";
  return "rendah";
}
