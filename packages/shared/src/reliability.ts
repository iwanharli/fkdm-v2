// How far a reporter's past reports can be relied on, as a hint for the officer deciding.

export type Reliability = "baru" | "baik" | "sedang" | "perhatian";

/** Decisions needed before a rate says anything. */
export const RELIABILITY_MIN_DECIDED = 3;

/**
 * From the reporter's earlier decided reports: too few to judge ("baru"), mostly accepted
 * ("baik", at least 70 %), often rejected ("perhatian", under 40 %), or in between.
 */
export function reliability(accepted: number, rejected: number): Reliability {
  const decided = accepted + rejected;
  if (decided < RELIABILITY_MIN_DECIDED) return "baru";
  const rate = accepted / decided;
  if (rate >= 0.7) return "baik";
  if (rate < 0.4) return "perhatian";
  return "sedang";
}
