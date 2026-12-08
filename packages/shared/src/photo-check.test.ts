import { expect, test } from "vitest";
import { destination } from "./geo.ts";
import { photoWarnings } from "./photo-check.ts";

const spot = { lat: -6.2088, lng: 106.8456 };
const report = {
  location: spot,
  occurredAt: new Date("2026-12-06T09:00:00Z"),
  createdAt: new Date("2026-12-06T10:00:00Z"),
};
const exif = (over = {}) => ({
  takenAt: new Date("2026-12-06T09:05:00Z"),
  camera: "Samsung SM-A515F",
  location: destination(spot, 0, 40),
  ...over,
});

test("a photo taken on the spot at the time raises nothing", () => {
  expect(photoWarnings(exif(), report)).toEqual([]);
  expect(photoWarnings(null, report)).toEqual([]);
});

test("far away, days before, or after sending is flagged", () => {
  expect(photoWarnings(exif({ location: destination(spot, 90, 2500) }), report)).toEqual([
    "Diambil 2,5 km dari titik kejadian",
  ]);
  expect(photoWarnings(exif({ takenAt: new Date("2026-12-03T08:00:00Z") }), report)[0]).toBe(
    "Diambil 3 hari sebelum kejadian",
  );
  expect(photoWarnings(exif({ takenAt: new Date("2026-12-06T12:00:00Z") }), report)[0]).toMatch(
    /setelah laporan dikirim/,
  );
});
