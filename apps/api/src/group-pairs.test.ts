import { describe, expect, it } from "vitest";
import { groupPairs } from "./group-pairs.ts";

const sorted = (groups: string[][]) => groups.map((g) => [...g].sort()).sort();

describe("groups of similar reports", () => {
  it("joins reports linked through others into one group", () => {
    expect(
      sorted(
        groupPairs([
          { a: "A", b: "B" },
          { a: "B", b: "C" },
          { a: "D", b: "E" },
        ]),
      ),
    ).toEqual([
      ["A", "B", "C"],
      ["D", "E"],
    ]);
  });

  it("keeps one group when the same pair or a cycle repeats", () => {
    expect(
      sorted(
        groupPairs([
          { a: "A", b: "B" },
          { a: "B", b: "A" },
          { a: "C", b: "A" },
        ]),
      ),
    ).toEqual([["A", "B", "C"]]);
  });

  it("has no groups without pairs", () => {
    expect(groupPairs([])).toEqual([]);
  });
});
