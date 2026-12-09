import { expect, test } from "vitest";
import {
  analysisPrompt,
  cleanSummary,
  type Facts,
  parseAnalysis,
  templateSummary,
} from "./summary-text.ts";

const facts: Facts = {
  total: 12,
  previousTotal: 8,
  changePercent: 50,
  urgent: 2,
  accepted: 5,
  rejected: 1,
  topCategories: [{ name: "Ketertiban Umum", count: 4 }],
  topRegions: [{ name: "Kec. Tebet", count: 3 }],
  keywords: ["jalan rusak"],
};

test("template summary states the trend, leaders and urgent reports", () => {
  const s = templateSummary(facts, "Jakarta Selatan");
  expect(s).toContain("naik 50% dari 8 laporan");
  expect(s).toContain("5 diterima, 1 ditolak, dan 6 masih menunggu");
  expect(s).toContain("Ketertiban Umum (4 laporan)");
  expect(s).toContain("Kec. Tebet (3 laporan)");
  expect(s).toContain("2 laporan mendesak");
  expect(s).not.toContain("—");
  expect(templateSummary({ ...facts, total: 0, previousTotal: 0 }, "X")).toContain(
    "sama seperti pekan sebelumnya",
  );
  expect(templateSummary({ ...facts, total: 0 }, "X")).toContain("turun dari 8 laporan");
  expect(templateSummary({ ...facts, accepted: 0, rejected: 0 }, "X")).toContain(
    "Semua laporan masih menunggu",
  );
  expect(templateSummary({ ...facts, changePercent: -12.5 }, "X")).toContain("turun 12,5%");
});

test("model output is cleaned to plain text without long dashes", () => {
  expect(cleanSummary("**Ringkasan**: laporan naik — terutama *banjir*.\n\n## x")).toBe(
    "Ringkasan: laporan naik, terutama banjir. x",
  );
});

test("analysis prompt carries the facts, and excerpts only when given", () => {
  const deep = {
    ...facts,
    scope: "Jakarta Selatan",
    week: { start: "2026-11-30", end: "2026-12-06" },
  };
  const withEx = analysisPrompt({
    facts: deep as never,
    excerpts: ["banjir di [nomor]"],
    previous: null,
  });
  expect(withEx).toContain('"scope":"Jakarta Selatan"');
  expect(withEx).toContain("- banjir di [nomor]");
  const without = analysisPrompt({
    facts: deep as never,
    excerpts: [],
    previous: "Pekan lalu sepi.",
  });
  expect(without).toContain("Tanpa cuplikan laporan");
  expect(without).toContain("Pekan lalu sepi.");
});

test("parseAnalysis validates the model's JSON and cleans long dashes", () => {
  const good = {
    headline: "Laporan naik tajam — terutama banjir",
    level: "waspada",
    levelReason: "Dua laporan mendesak menunggu.",
    summary: "Ringkas.",
    trend: "Naik 50%.",
    issues: [{ title: "Banjir", detail: "Di Tebet.", evidence: "4 laporan" }],
    regions: [{ name: "Tebet", note: "Terbanyak." }],
    timing: "Malam hari.",
    response: "Dua lewat tenggat.",
    signals: [],
    recommendations: ["Koordinasi dengan kelurahan."],
  };
  const parsed = parseAnalysis(`Berikut: \`\`\`json\n${JSON.stringify(good)}\n\`\`\``);
  expect(parsed?.headline).toBe("Laporan naik tajam, terutama banjir");
  expect(parseAnalysis("bukan json")).toBeNull();
  expect(parseAnalysis(JSON.stringify({ ...good, level: "darurat" }))).toBeNull();
  expect(parseAnalysis(JSON.stringify({ ...good, recommendations: [] }))).toBeNull();
});
