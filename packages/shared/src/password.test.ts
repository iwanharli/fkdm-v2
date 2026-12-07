import { expect, test } from "vitest";
import { randomPassword } from "./password.ts";

test("random passwords are long enough, readable and different", () => {
  const all = new Set(Array.from({ length: 200 }, () => randomPassword()));
  expect(all.size).toBe(200);
  for (const p of all) expect(p).toMatch(/^[A-HJ-NP-Za-km-np-z2-9]{12}$/);
});
