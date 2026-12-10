import { describe, expect, it } from "vitest";
import { summaryScope } from "./summary-scope.ts";

const available = [null, "31.71", "31.71.01"];

describe("scope of the weekly summaries", () => {
  it("uses the deepest scope that contains the chosen region", () => {
    expect(summaryScope(available, "31.71.01.1001", null)).toBe("31.71.01");
    expect(summaryScope(available, "31.71.02", null)).toBe("31.71");
    expect(summaryScope(available, "31.72", null)).toBe(null);
    expect(summaryScope(available, null, null)).toBe(null);
  });

  it("never goes wider than the caller's own region", () => {
    expect(summaryScope(available, null, "31.71")).toBe("31.71");
    expect(summaryScope(available, "31.71.01", "31.71")).toBe("31.71.01");
    expect(summaryScope(available, null, "31.73")).toBe("31.73");
  });
});
