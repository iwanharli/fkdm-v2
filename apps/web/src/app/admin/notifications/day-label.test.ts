import { expect, test } from "vitest";
import { dayLabel } from "./notifications-view";

test("groups by Jakarta day, not UTC", () => {
  const now = new Date("2026-12-08T03:00:00Z"); // 10.00 WIB
  expect(dayLabel(new Date("2026-12-07T18:30:00Z"), now)).toBe("Hari ini"); // 01.30 WIB on the 8th
  expect(dayLabel(new Date("2026-12-07T16:00:00Z"), now)).toBe("Kemarin"); // 23.00 WIB on the 7th
  expect(dayLabel(new Date("2026-12-05T03:00:00Z"), now)).toContain("5 Desember 2026");
});
