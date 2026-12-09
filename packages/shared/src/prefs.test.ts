import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, inQuietHours, readPrefs } from "./management.ts";

// 2026-12-09 at the given WIB time (UTC+7).
const wib = (hhmm: string) => new Date(`2026-12-09T${hhmm}:00+07:00`);
const quiet = (start: string, end: string) => ({
  ...DEFAULT_PREFS,
  quiet: { enabled: true, start, end },
});

describe("inQuietHours", () => {
  it("handles a window that crosses midnight", () => {
    const p = quiet("22:00", "06:00");
    expect(inQuietHours(p, wib("23:30"))).toBe(true);
    expect(inQuietHours(p, wib("05:59"))).toBe(true);
    expect(inQuietHours(p, wib("06:00"))).toBe(false);
    expect(inQuietHours(p, wib("12:00"))).toBe(false);
  });
  it("handles a same-day window and the off switch", () => {
    expect(inQuietHours(quiet("12:00", "13:00"), wib("12:30"))).toBe(true);
    expect(inQuietHours(quiet("12:00", "13:00"), wib("13:30"))).toBe(false);
    expect(inQuietHours(DEFAULT_PREFS, wib("23:30"))).toBe(false);
  });
});

describe("readPrefs", () => {
  it("fills missing fields and rejects broken ones", () => {
    expect(readPrefs(null)).toEqual(DEFAULT_PREFS);
    expect(readPrefs({ emailUrgent: false }).emailUrgent).toBe(false);
    expect(readPrefs({ emailUrgent: false }).quiet).toEqual(DEFAULT_PREFS.quiet);
    expect(readPrefs({ quiet: { enabled: true, start: "25:00", end: "06:00" } })).toEqual(
      DEFAULT_PREFS,
    );
  });
});
