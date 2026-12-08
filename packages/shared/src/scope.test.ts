import { expect, test } from "vitest";
import { regionWithin, seesSensitive } from "./scope.ts";

test("a chosen region never widens the staff member's scope", () => {
  expect(regionWithin("31.74.02", "31.74")).toBe("31.74.02");
  expect(regionWithin("31.74", "31.74")).toBe("31.74");
  expect(regionWithin("31.71", "31.74")).toBe("31.74");
  expect(regionWithin("31.741", "31.74")).toBe("31.74");
  expect(regionWithin(undefined, "31.74")).toBe("31.74");
  expect(regionWithin("31.71", null)).toBe("31.71");
  expect(regionWithin(undefined, null)).toBeNull();
});

test("only superadmins and province-wide admins see who sent a sensitive report", () => {
  expect(seesSensitive({ role: "superadmin", regionCode: "31.71" })).toBe(true);
  expect(seesSensitive({ role: "admin", regionCode: "31" })).toBe(true);
  expect(seesSensitive({ role: "admin", regionCode: null })).toBe(true);
  expect(seesSensitive({ role: "admin", regionCode: "31.74.01" })).toBe(false);
  expect(seesSensitive({ role: "viewer", regionCode: null })).toBe(false);
  expect(seesSensitive({ role: "member", regionCode: "31" })).toBe(false);
});
