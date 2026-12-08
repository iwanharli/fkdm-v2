import { expect, test } from "vitest";
import {
  cleanLine,
  cleanName,
  cleanText,
  cleanTitle,
  fixOccurredAt,
  inJakarta,
  mapCustomCategory,
  normalizeEmail,
  normalizePhone,
  placeholderEmail,
} from "./clean.ts";

test("text clean-up", () => {
  expect(cleanLine("  a​  b\t c ")).toBe("a b c");
  expect(cleanLine(" - ")).toBeNull();
  expect(cleanText("satu  \r\n\r\n\r\n\r\n  dua ")).toBe("satu\n\ndua");
});

test("names and titles", () => {
  expect(cleanName("BUDI  SANTOSO")).toBe("Budi Santoso");
  expect(cleanName("siti nur-aini")).toBe("Siti Nur-Aini");
  expect(cleanName("McDonald van Basten")).toBe("McDonald van Basten");
  expect(cleanTitle("  MONITORING WILAYAH RW 05 ")).toBe("Monitoring wilayah rw 05");
  expect(cleanTitle("banjir di jalan")).toBe("Banjir di jalan");
});

test("phones and emails", () => {
  expect(normalizePhone("0812-3456-7890")).toBe("+6281234567890");
  expect(normalizePhone("+62 812 3456 789")).toBe("+628123456789");
  expect(normalizePhone("62812345678")).toBe("+62812345678");
  expect(normalizePhone("6281234567")).toBeNull();
  expect(normalizePhone("021-555-1234")).toBeNull();
  expect(normalizePhone("12345")).toBeNull();
  expect(normalizeEmail(" Budi@Mail.COM ")).toBe("budi@mail.com");
  expect(normalizeEmail("budi@mail")).toBeNull();
  expect(placeholderEmail("B263AB")).toBe("b263ab@tanpa-email.invalid");
});

test("location and dates", () => {
  expect(inJakarta({ x: 106.8, y: -6.2 })).toBe(true);
  expect(inJakarta({ x: 110.4, y: -7.0 })).toBe(false);
  const created = new Date("2026-05-01T10:00:00Z");
  expect(fixOccurredAt(new Date("2026-05-05T00:00:00Z"), created)).toBe(created);
  const earlier = new Date("2026-04-30T08:00:00Z");
  expect(fixOccurredAt(earlier, created)).toBe(earlier);
});

test("custom categories map by keyword and root", () => {
  expect(mapCustomCategory("LK", "MONITORING  wilayah")?.target).toBe("LK-MON");
  expect(mapCustomCategory("LK", "Kesehatan")?.target).toBe("LK-KESRA");
  expect(mapCustomCategory("LK", "Lingkungan")?.target).toBe("LK-EKBANG");
  expect(mapCustomCategory("IA", "Kesehatan")?.target).toBe("IA-SOS-04");
  expect(mapCustomCategory("LK", "Masalah Khusus")).toBeNull();
  // Short words only match whole: "pertemuan" is not "rt".
  expect(mapCustomCategory("LK", "Pertemuan")).toBeNull();
  expect(mapCustomCategory("LK", "Kerja bakti RT 05")?.target).toBe("LK-PEM");
});
