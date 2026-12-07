import { expect, test } from "vitest";

process.env.DATABASE_URL ??= "postgres://unused@localhost/unused";
const { periodDays } = await import("./sql.ts");

test("counts the days a period spans", () => {
  expect(periodDays({ days: 30 })).toBe(30);
  expect(periodDays({ days: null })).toBeNull();
  // A custom range is inclusive of both ends.
  expect(periodDays({ days: null, from: "2026-01-25", to: "2026-01-25" })).toBe(1);
  expect(periodDays({ days: 7, from: "2026-01-01", to: "2026-01-31" })).toBe(31);
  // Only an end date: no lower bound, like "all time".
  expect(periodDays({ days: 7, to: "2026-01-31" })).toBeNull();
});
