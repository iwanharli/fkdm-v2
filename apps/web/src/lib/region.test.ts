import { expect, test } from "vitest";
import { effectiveRegion, regionAt, staffRegionScope } from "./region";

test("cuts a code to a level", () => {
  expect(regionAt("31.74.02.1006", 5)).toBe("31.74");
  expect(regionAt("31.74.02.1006", 8)).toBe("31.74.02");
  expect(regionAt("31.74", 8)).toBe("");
});

test("superadmins are not scoped; others keep their own region", () => {
  expect(staffRegionScope({ role: "superadmin", regionCode: "31.74" })).toBe("");
  expect(staffRegionScope({ role: "admin", regionCode: "31.74" })).toBe("31.74");
  expect(staffRegionScope({ role: "viewer", regionCode: null })).toBe("");
});

test("the chosen region stays inside the scope", () => {
  expect(effectiveRegion("", "")).toBe("");
  expect(effectiveRegion("31.71", "")).toBe("31.71");
  // Staff of Jakarta Selatan: nothing chosen, or a choice outside it (e.g. left over from
  // another session), falls back to their region; a deeper choice inside it is kept.
  expect(effectiveRegion("", "31.74")).toBe("31.74");
  expect(effectiveRegion("31.71.03", "31.74")).toBe("31.74");
  expect(effectiveRegion("31.74.02", "31.74")).toBe("31.74.02");
});
