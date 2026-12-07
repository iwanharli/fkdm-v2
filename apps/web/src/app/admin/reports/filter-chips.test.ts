import { expect, test } from "vitest";
import { legacyGlobals } from "./filter-chips";

const from = (q: string) => {
  const p = new URLSearchParams(q);
  return (k: string) => p.get(k) ?? "";
};

test("old links hand their region and period to the global filters", () => {
  expect(legacyGlobals(from("status=submitted"))).toBeNull();
  expect(legacyGlobals(from("city=31.71&district=31.71.03&days=7"))).toEqual({
    region: "31.71.03",
    range: null,
    days: 7,
  });
  // A date range wins over a preset period.
  expect(legacyGlobals(from("days=30&from=2026-01-01&to=2026-01-31"))).toEqual({
    region: "",
    range: { from: "2026-01-01", to: "2026-01-31" },
    days: null,
  });
});
