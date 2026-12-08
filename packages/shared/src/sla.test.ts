import { expect, test } from "vitest";
import { reviewSla } from "./sla.ts";

const at = (h: number) => new Date(Date.UTC(2026, 11, 9, h));

test("urgent reports have 2 hours, others 24", () => {
  expect(reviewSla(at(0), "high", at(0)).state).toBe("ok");
  expect(reviewSla(at(0), "high", at(1)).state).toBe("soon");
  expect(reviewSla(at(0), "high", at(2)).state).toBe("late");
  expect(reviewSla(at(0), "normal", at(11)).state).toBe("ok");
  expect(reviewSla(at(0), "normal", at(12)).state).toBe("soon");
  expect(reviewSla(at(0), "normal", at(23)).dueAt).toEqual(at(24));
});
