import { expect, test } from "vitest";
import { regionWithin } from "./scope.ts";

test("a chosen region never widens the staff member's scope", () => {
  expect(regionWithin("31.74.02", "31.74")).toBe("31.74.02");
  expect(regionWithin("31.74", "31.74")).toBe("31.74");
  expect(regionWithin("31.71", "31.74")).toBe("31.74");
  expect(regionWithin("31.741", "31.74")).toBe("31.74");
  expect(regionWithin(undefined, "31.74")).toBe("31.74");
  expect(regionWithin("31.71", null)).toBe("31.71");
  expect(regionWithin(undefined, null)).toBeNull();
});
