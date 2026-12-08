import { expect, test } from "vitest";
import {
  cleanLine,
  cleanName,
  cleanText,
  cleanTitle,
  fixOccurredAt,
  inJakarta,
  isTestReport,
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

test("custom categories: subject first, then plain monitoring", () => {
  const to = (t: string) => mapCustomCategory(t).target;
  expect(to("MONITORING  wilayah")).toBe("LK-MON");
  expect(to("monitoring posyandu lansia")).toBe("LK-KESRA");
  expect(to("monitoring penopingan pohon")).toBe("LK-EKBANG");
  expect(to("monitoring apel cipkon")).toBe("LK-KESBANG");
  expect(to("monitoring rapat koordinasi kewilayahan")).toBe("LK-PEM");
  expect(to("test akun")).toBe("UJI");
  // Place names that look like keywords.
  expect(to("kerja bakti grebeg lumpur jl roa malaka utara")).toBe("LK-EKBANG");
  expect(to("pemadaman listrik lama")).toBe("LK-EKBANG");
  expect(to("monitoring kegiatan silaturahmi")).toBe("LK-PEM");
  expect(to("monitoring wilayah rw 07 komplek permata kedaung kali angke")).toBe("LK-MON");
  // Nothing matches: plain monitoring, marked as fallback.
  expect(mapCustomCategory("-")).toEqual({ target: "LK-MON", fallback: true });
});

test("test reports are recognised, real activities are not", () => {
  expect(isTestReport("Test by system", "TEST BY SYSTEM")).toBe(true);
  expect(isTestReport("Telah Terjadi Demo Kenaikan BBM", "test")).toBe(true);
  expect(isTestReport("Test33", "test")).toBe(true);
  expect(isTestReport("Koordinasi Kegiatan", "Test pembuatan laporan")).toBe(true);
  expect(isTestReport("Tes Laporan", "Maaf.. tes pelaporan.")).toBe(true);
  expect(isTestReport("Monitoring Kejadian", "Tes mencoba")).toBe(true);
  expect(isTestReport("Silaturahmi Dan Trial Aplikasi", "Silaturahmi dan trial aplikasi")).toBe(
    false,
  );
  expect(isTestReport("Monitoring test kesehatan gratis", ".")).toBe(false);
  expect(isTestReport("Tes urine narkoba di RW 03", "Kegiatan tes urine bersama BNN")).toBe(false);
});
