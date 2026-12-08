import { expect, test } from "vitest";
import { tileColor } from "./category-step.tsx";

test("tileColor keeps readable colours and drops missing or near-black ones", () => {
  expect(tileColor("#2a9d6f")).toBe("#2a9d6f");
  expect(tileColor("#1a237e")).toBeNull();
  expect(tileColor(null)).toBeNull();
  expect(tileColor("red")).toBeNull();
});
