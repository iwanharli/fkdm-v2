import { expect, test } from "vitest";
import { alertLevel, alertness } from "./alertness.ts";

const calm = {
  urgentPending: 0,
  waiting: 0,
  late: 0,
  spikes: 0,
  rises: 0,
  total: 10,
  previousTotal: 10,
};

test("a quiet period scores 0 (normal)", () => {
  expect(alertness(calm)).toMatchObject({ score: 0, level: "normal" });
});

test("each part is capped, so the index stays within 0-100", () => {
  const worst = alertness({
    urgentPending: 50,
    waiting: 10,
    late: 99,
    spikes: 9,
    rises: 9,
    total: 500,
    previousTotal: 1,
  });
  expect(worst.score).toBe(100);
  expect(worst.level).toBe("awas");
});

test("parts add up: one urgent report and half the queue late", () => {
  const r = alertness({ ...calm, urgentPending: 1, waiting: 4, late: 2 });
  expect(r.parts).toMatchObject({ urgent: 10, backlog: 10, signals: 0, growth: 0 });
  expect(r.score).toBe(20);
  expect(alertLevel(25)).toBe("waspada");
  expect(alertLevel(50)).toBe("siaga");
});

test("fewer reports than before never lowers the index below its other parts", () => {
  expect(alertness({ ...calm, total: 2, previousTotal: 10 }).parts.growth).toBe(0);
  expect(alertness({ ...calm, total: 20, previousTotal: 10 }).parts.growth).toBe(15);
});
