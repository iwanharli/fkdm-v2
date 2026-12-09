import { describe, expect, it } from "vitest";
import { groupActivity } from "./profile-sections";

const at = (iso: string) => new Date(iso);
const row = (iso: string, title: string, detail: string | null = null) => ({
  at: at(iso),
  kind: "auth.sign_in",
  title,
  detail,
  url: null,
});

describe("groupActivity", () => {
  it("splits by WIB day and folds back-to-back repeats", () => {
    const now = at("2026-12-09T15:00:00Z"); // 22.00 WIB
    const days = groupActivity(
      [
        row("2026-12-09T15:06:00Z", "Masuk", "IP local"),
        row("2026-12-09T15:05:00Z", "Masuk", "IP local"),
        row("2026-12-09T15:02:00Z", "Foto"),
        row("2026-12-09T15:01:00Z", "Masuk", "IP local"),
        row("2026-12-08T16:30:00Z", "Masuk", "IP local"), // 23.30 WIB on the 8th
        row("2026-12-08T10:30:00Z", "Masuk", "IP local"),
      ],
      now,
    );
    expect(days.map((d) => d.label)).toEqual(["Hari ini", "Kemarin"]);
    expect(days[0].rows.map((r) => r.count)).toEqual([2, 1, 1]);
    expect(days[0].rows[0].first).toEqual(at("2026-12-09T15:05:00Z"));
    expect(days[1].rows).toHaveLength(1);
    expect(days[1].rows[0].count).toBe(2);
  });
});
