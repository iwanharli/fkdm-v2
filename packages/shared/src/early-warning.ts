// Early warning: a field (bidang) reported much more in a district this week than it usually is.

/** Days in the "now" window, and weeks of history it is compared with. */
export const SPIKE_WINDOW_DAYS = 7;
export const SPIKE_BASELINE_WEEKS = 4;

export type SpikeLevel = "lonjakan" | "naik";

/**
 * Compares this week's count with the weekly average before it. A quiet place (average near
 * zero) counts as half a report a week, so one or two reports alone never raise an alarm.
 */
export function spikeLevel(recent: number, weeklyAverage: number): SpikeLevel | null {
  const usual = Math.max(weeklyAverage, 0.5);
  if (recent >= 3 && recent >= 2 * usual) return "lonjakan";
  if (recent >= 2 && recent >= 1.5 * usual) return "naik";
  return null;
}
