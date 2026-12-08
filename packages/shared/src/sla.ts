// How long a report may wait for review before it counts as late (and, later, is escalated).
// shortcut: fixed here; move to the settings table once superadmins need to change them.
export const REVIEW_SLA_HOURS = { high: 2, normal: 24 } as const;

export type SlaState = "ok" | "soon" | "late";

/**
 * Where a waiting report stands against its review deadline: on time, past half its time
 * ("soon"), or late. `ratio` is the share of the allowed time used (may exceed 1).
 */
export function reviewSla(
  createdAt: Date,
  urgency: keyof typeof REVIEW_SLA_HOURS,
  now = new Date(),
) {
  const allowedMs = REVIEW_SLA_HOURS[urgency] * 3_600_000;
  const dueAt = new Date(createdAt.getTime() + allowedMs);
  const ratio = (now.getTime() - createdAt.getTime()) / allowedMs;
  const state: SlaState = ratio >= 1 ? "late" : ratio >= 0.5 ? "soon" : "ok";
  return { dueAt, ratio, state };
}
