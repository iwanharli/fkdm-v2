import { expect, test } from "vitest";
import { spikeLevel } from "./early-warning.ts";

test("a field reported twice as often as usual (at least 3) is a spike", () => {
  expect(spikeLevel(6, 2)).toBe("lonjakan");
  expect(spikeLevel(3, 0)).toBe("lonjakan");
  expect(spikeLevel(3, 1)).toBe("lonjakan");
  expect(spikeLevel(3, 1.8)).toBe("naik");
  expect(spikeLevel(2, 0)).toBe("naik");
});

test("ordinary weeks and single reports raise nothing", () => {
  expect(spikeLevel(1, 0)).toBeNull();
  expect(spikeLevel(4, 3)).toBeNull();
  expect(spikeLevel(0, 2)).toBeNull();
});
