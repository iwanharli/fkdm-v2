import { expect, test } from "vitest";
import { issueLevel } from "./issues.ts";

test("issue level rises with reports and urgent ones", () => {
  expect(issueLevel(2, 0)).toBe("rendah");
  expect(issueLevel(4, 0)).toBe("sedang");
  expect(issueLevel(2, 1)).toBe("sedang");
  expect(issueLevel(10, 0)).toBe("tinggi");
  expect(issueLevel(3, 2)).toBe("tinggi");
});
