import { expect, test } from "vitest";
import { activeHref, NAV, sectionTabs } from "./nav";

const items = NAV.flatMap((g) => g.items);

test("a tabbed page lights its menu entry", () => {
  expect(activeHref("/admin/queue", items)).toBe("/admin/queue");
  expect(activeHref("/admin/analysis/ringkasan", items)).toBe("/admin/analysis");
  expect(activeHref("/admin/audit", items)).toBe("/admin/settings");
  expect(activeHref("/admin/reports/FK-1", items)).toBe("/admin/reports");
});

test("tabs show on the tabbed pages only, filtered by role", () => {
  expect(sectionTabs("/admin/analysis", "viewer").map((t) => t.label)).toEqual([
    "Analisis",
    "Klasifikasi Isu",
    "Ringkasan Mingguan",
    "Brief Instansi",
    "Kinerja Wilayah",
  ]);
  expect(sectionTabs("/admin/analysis/x", "admin")).toEqual([]);
  expect(sectionTabs("/admin/settings/aturan", "superadmin")).toHaveLength(14);
  expect(sectionTabs("/admin/settings", "admin")).toEqual([]);
});
