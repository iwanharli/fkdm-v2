import { expect, test } from "vitest";
import { bucketLabel, fileSize, shortRegion } from "./format.ts";

test("labels trend buckets for axes and tables", () => {
  expect(bucketLabel("2026-01-25", "day")).toBe("25 Jan");
  expect(bucketLabel("2026-01-25", "day", true)).toBe("25 Jan 2026");
  expect(bucketLabel("2026-12-07", "week", true)).toBe("Minggu mulai 7 Des 2026");
  expect(bucketLabel("2026-08-01", "month")).toBe("Agu 26");
  expect(bucketLabel("2026-01-01", "year")).toBe("2026");
});

test("shortens administrative region names", () => {
  expect(shortRegion("Kota Administrasi Jakarta Selatan")).toBe("Jakarta Selatan");
  expect(shortRegion("Kabupaten Administrasi Kepulauan Seribu")).toBe("Kab. Kepulauan Seribu");
  expect(shortRegion("Setiabudi")).toBe("Setiabudi");
});

test("formats file sizes", () => {
  expect(fileSize(820)).toBe("820 B");
  expect(fileSize(1434)).toBe("1,4 KB");
  expect(fileSize(3_355_443)).toBe("3,2 MB");
});
