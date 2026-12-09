// How long a report may wait for review before it counts as late (and, later, is escalated).
import { DEFAULT_RULES, type ReviewRules } from "./rules.ts";

export type SlaState = "ok" | "soon" | "late";

/**
 * Where a waiting report stands against its review deadline: on time, past half its time
 * ("soon"), or late. `ratio` is the share of the allowed time used (may exceed 1).
 */
export function reviewSla(
  createdAt: Date,
  urgency: keyof ReviewRules["sla"],
  now = new Date(),
  sla: ReviewRules["sla"] = DEFAULT_RULES.sla,
) {
  const allowedMs = sla[urgency] * 3_600_000;
  const dueAt = new Date(createdAt.getTime() + allowedMs);
  const ratio = (now.getTime() - createdAt.getTime()) / allowedMs;
  const state: SlaState = ratio >= 1 ? "late" : ratio >= 0.5 ? "soon" : "ok";
  return { dueAt, ratio, state };
}
