import type { Analysis } from "@fkdm/shared";
import { describe, expect, it } from "vitest";
import { analysisHtml, change, findings } from "./analysis-pdf.ts";

const base: Analysis = {
  scope: { code: null, name: "Seluruh Jakarta" },
  total: 10,
  trend: {
    bucket: "month",
    points: [
      { start: "2026-11-01", count: 4 },
      { start: "2026-12-01", count: 6 },
    ],
  },
  status: { submitted: 2, accepted: 6, rejected: 2 },
  urgency: { normal: 7, high: 3 },
  reportType: [],
  gender: { male: 5, female: 4, unknown: 1 },
  subCategories: [],
  kpis: { reporters: 4, newReporters: 1, medianHours: 5 },
  previous: { total: 8, accepted: 4, rejected: 1, high: 3, reporters: 3, medianHours: 6 },
  rhythm: [{ dow: 6, hour: 22, count: 4 }],
  fields: [
    {
      code: "IA-SOS",
      name: "Sosial",
      color: null,
      count: 6,
      previous: 2,
      accepted: 4,
      rejected: 1,
      high: 2,
      medianHours: 3,
    },
  ],
  fieldTrend: [],
  regions: {
    level: "kota",
    rows: [
      { code: "31.74", name: "Kota Administrasi Jakarta Selatan", count: 7, previous: 5, high: 2 },
    ],
  },
  matrix: [],
  topReporters: [],
  keywords: [],
  aiSummary: null,
};

describe("change", () => {
  it("compares with the previous period", () => {
    expect(change(12, 10)).toBe("+20%");
    expect(change(5, 10)).toBe("-50%");
    expect(change(10, 10)).toBe("tetap");
    expect(change(3, 0)).toBe("+3 dari 0");
    expect(change(3, null)).toBe("");
  });
});

describe("findings", () => {
  it("writes the headline facts in words", () => {
    const f = findings(base);
    expect(f[0]).toBe(
      "Tercatat 10 laporan di Seluruh Jakarta (+25% dibanding periode sebelumnya).",
    );
    expect(f).toContain("Bidang terbanyak: Sosial, 6 laporan (60%).");
    expect(f).toContain(
      "Wilayah dengan laporan terbanyak: Jakarta Selatan (7 laporan, 2 mendesak).",
    );
    expect(f).toContain("Kejadian paling sering dilaporkan pada Sabtu sekitar pukul 22.00 WIB.");
  });
});

describe("analysisHtml", () => {
  it("has a cover, the contents with page numbers and eight one-page sections", () => {
    const html = analysisHtml({
      data: base,
      logo: null,
      scope: [],
      printedBy: "<b>x</b>",
      printedAt: "-",
    });
    expect(html).toContain("Daftar isi");
    expect(html.match(/class="pg">\d+</g)).toHaveLength(8);
    expect(html.match(/<div class="page">/g)).toHaveLength(9); // contents + 8 sections (cover has its own class)
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;"); // names are escaped
  });
});
