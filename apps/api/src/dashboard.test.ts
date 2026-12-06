import { expect, test } from "vitest";

process.env.DATABASE_URL ??= "postgres://unused@localhost/unused";
const { bucketFor } = await import("./dashboard.ts");

test("picks a readable bucket for the period", () => {
  expect(bucketFor(7)).toBe("day");
  expect(bucketFor(31)).toBe("day");
  expect(bucketFor(90)).toBe("week");
  expect(bucketFor(365)).toBe("month");
  expect(bucketFor(null)).toBe("month");
});
