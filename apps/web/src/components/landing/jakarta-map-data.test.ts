import { expect, test } from "vitest";
import { MAP_DOTS, VILLAGE_POINTS } from "./jakarta-map-data";

// The map renders one element per point, keyed by its coordinates.
test.each([
  ["MAP_DOTS", MAP_DOTS],
  ["VILLAGE_POINTS", VILLAGE_POINTS],
])("%s has no two points at the same spot", (_, points) => {
  const keys = points.map(([x, y]) => `${x}-${y}`);
  expect(keys.length - new Set(keys).size).toBe(0);
});
