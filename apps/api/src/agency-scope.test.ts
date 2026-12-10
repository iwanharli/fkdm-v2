import { expect, test } from "vitest";
import { inside } from "./agency-scope.ts";

test("staff see agencies working inside their region", () => {
  expect(inside(null, null)).toBe(true);
  expect(inside("31", null)).toBe(true);
  expect(inside("31", "31.73")).toBe(true);
  expect(inside("31.73", null)).toBe(false);
  expect(inside("31.73", "31.73.01")).toBe(true);
  expect(inside("31.73", "31.74")).toBe(false);
});
