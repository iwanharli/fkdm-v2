import type { ReportDetail } from "@fkdm/shared";
import { expect, test } from "vitest";
import { documentationHtml, reportHtml, shortRegion } from "./html.ts";

const report = {
  code: "FK-1",
  title: "Banjir <script>alert(1)</script>",
  description: 'Baris 1\nBaris 2 & "kutip"',
  status: "accepted",
  urgency: "high",
  occurredAt: new Date("2026-12-08T01:00:00Z"),
  createdAt: new Date("2026-12-08T02:00:00Z"),
  locationText: "Jl. Uji",
  location: { lat: -6.2, lng: 106.8 },
  distanceM: 12,
  suggestedAction: null,
  stakeholder: null,
  customCategory: null,
  categoryPath: [{ code: "IA", name: "Informasi Awal", color: null }],
  regionPath: [{ code: "31.74", name: "Kota Administrasi Jakarta Selatan", level: 2 }],
  reporter: { name: "Siti", code: "USR-1", email: "", phone: null },
  reviewer: null,
  attachments: [{ id: "x", name: "a.jpg", mimeType: "image/jpeg", sizeBytes: 1, url: "" }],
  events: [],
  assignees: [],
} as unknown as ReportDetail;

test("report PDF escapes user text and keeps line breaks", () => {
  const html = reportHtml(report, {
    logo: null,
    photos: [],
    documents: [],
    printedBy: "Admin",
    link: "https://x/r",
  });
  expect(html).not.toContain("<script>");
  expect(html).toContain("Banjir &lt;script&gt;");
  expect(html).toContain("Baris 1<br>Baris 2 &amp; &quot;kutip&quot;");
  expect(html).toContain("Jakarta Selatan");
  expect(html).not.toContain("Kota Administrasi");
  // Decided v1 reports without a recorded reviewer do not claim to be unreviewed.
  expect(html).not.toContain("Belum ditinjau");
  expect(html).toContain("1 foto tidak dimuat");
});

test("documentation says when it holds only part of the reports", () => {
  const html = documentationHtml({
    logo: null,
    rows: [],
    summary: { total: 250, submitted: 1, accepted: 1, rejected: 1, urgent: 0, byArea: [] },
    filters: [["Wilayah", "Seluruh DKI Jakarta"]],
    printedBy: "Admin",
    limit: 100,
  });
  expect(html).toContain("0 laporan pertama");
  expect(html).toContain("dari 250");
});

test("shortRegion", () => {
  expect(shortRegion("Kabupaten Administrasi Kepulauan Seribu")).toBe("Kab. Kepulauan Seribu");
});
