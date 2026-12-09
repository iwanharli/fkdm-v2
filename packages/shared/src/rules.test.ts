import { expect, test } from "vitest";
import { DEFAULT_RULES, parseRules, reviewRules } from "./rules.ts";

test("missing or broken settings fall back to the defaults", () => {
  expect(parseRules(undefined)).toEqual(DEFAULT_RULES);
  expect(parseRules({ sla: { high: 0, normal: 24 } })).toEqual(DEFAULT_RULES);
});

test("urgent may not wait longer than normal, rise may not exceed spike", () => {
  expect(reviewRules.safeParse({ ...DEFAULT_RULES, sla: { high: 30, normal: 24 } }).success).toBe(
    false,
  );
  expect(reviewRules.safeParse({ ...DEFAULT_RULES, rise: { min: 4, ratio: 1.5 } }).success).toBe(
    false,
  );
  expect(parseRules({ ...DEFAULT_RULES, sla: { high: 4, normal: 48 } }).sla.high).toBe(4);
});
