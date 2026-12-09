// Early warning: a field (bidang) reported much more in a district this week than it usually is.
import { DEFAULT_RULES, type ReviewRules } from "./rules.ts";

/** Days in the "now" window, and weeks of history it is compared with. */
export const SPIKE_WINDOW_DAYS = 7;
export const SPIKE_BASELINE_WEEKS = 4;

export type SpikeLevel = "lonjakan" | "naik";

/**
 * Compares this week's count with the weekly average before it. A quiet place (average near
 * zero) counts as half a report a week, so one or two reports alone never raise an alarm.
 */
export function spikeLevel(
  recent: number,
  weeklyAverage: number,
  rules: Pick<ReviewRules, "spike" | "rise"> = DEFAULT_RULES,
): SpikeLevel | null {
  const usual = Math.max(weeklyAverage, 0.5);
  const { spike, rise } = rules;
  if (recent >= spike.min && recent >= spike.ratio * usual) return "lonjakan";
  if (recent >= rise.min && recent >= rise.ratio * usual) return "naik";
  return null;
}
