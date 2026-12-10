import { describe, expect, it } from "vitest";
import { parseAgencyAdvice } from "./agency-text.ts";

const answer = (evidence: string[]) =>
  `Berikut brief:\n${JSON.stringify({
    headline: "Genangan berulang di Bangka",
    situation: "Ada 4 laporan — naik dari pekan lalu.",
    priorities: [
      { title: "Saluran tersumbat", location: "Bangka", action: "Periksa saluran.", evidence },
    ],
  })}`;

describe("agency brief from the model", () => {
  it("keeps only report codes that are in the data", () => {
    const brief = parseAgencyAdvice(answer(["ab12", "ZZ99", "AB12"]), new Set(["AB12"]));
    expect(brief?.priorities[0]?.evidence).toEqual(["AB12"]);
  });

  it("removes long dashes", () => {
    expect(parseAgencyAdvice(answer([]), new Set())?.situation).toBe(
      "Ada 4 laporan, naik dari pekan lalu.",
    );
  });

  it("rejects an answer without priorities", () => {
    expect(parseAgencyAdvice('{"headline":"x","situation":"y","priorities":[]}', new Set())).toBe(
      null,
    );
  });
});
