import { expect, test } from "vitest";
import { isCoordinator } from "./enums.ts";

test("coordinators are volunteers placed above a village", () => {
  expect(isCoordinator({ role: "member", regionCode: "31.74" })).toBe(true);
  expect(isCoordinator({ role: "member", regionCode: "31.74.02" })).toBe(true);
  expect(isCoordinator({ role: "member", regionCode: "31.74.02.1006" })).toBe(false);
  expect(isCoordinator({ role: "member", regionCode: null })).toBe(false);
  expect(isCoordinator({ role: "admin", regionCode: "31.74" })).toBe(false);
});
