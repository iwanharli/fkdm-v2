import { expect, test } from "vitest";
import { generateReportCode } from "./report-code.ts";

test("report code has the public format and varies", () => {
  const codes = new Set(Array.from({ length: 1000 }, generateReportCode));
  for (const code of codes)
    expect(code).toMatch(/^FK-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
  expect(codes.size).toBe(1000);
});
