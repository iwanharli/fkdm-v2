import { expect, test } from "vitest";
import { clampToRadius, destination, distanceMeters } from "./geo.ts";

const monas = { lat: -6.1754, lng: 106.8272 };

test("distance matches known values", () => {
  // 0.001° of latitude ≈ 111.2 m
  expect(distanceMeters(monas, { lat: monas.lat + 0.001, lng: monas.lng })).toBeCloseTo(111.2, 0);
  expect(distanceMeters(monas, monas)).toBe(0);
});

test("destination travels the requested distance", () => {
  for (const bearing of [0, 45, 90, 200, 315]) {
    expect(distanceMeters(monas, destination(monas, bearing, 50))).toBeCloseTo(50, 3);
  }
});

test("clamp keeps points inside and pulls outside points to the edge", () => {
  const inside = destination(monas, 30, 20);
  expect(clampToRadius(monas, inside, 50)).toEqual(inside);
  const outside = destination(monas, 120, 400);
  const clamped = clampToRadius(monas, outside, 50);
  expect(distanceMeters(monas, clamped)).toBeCloseTo(50, 3);
});
