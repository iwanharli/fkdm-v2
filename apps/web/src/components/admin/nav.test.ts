import { expect, test } from "vitest";
import { activeHref, NAV, sectionTabs } from "./nav";

const items = NAV.flatMap((g) => g.items);

test("a tabbed page lights its menu entry", () => {
  expect(activeHref("/admin/command-center", items)).toBe("/admin/command-center");
  expect(activeHref("/admin/analysis/ringkasan", items)).toBe("/admin/analysis");
  expect(activeHref("/admin/audit", items)).toBe("/admin/settings");
  expect(activeHref("/admin/reports/FK-1", items)).toBe("/admin/reports");
});

test("tabs show on the tabbed pages only, filtered by role", () => {
  expect(sectionTabs("/admin/analysis", "viewer").map((t) => t.label)).toEqual([
    "Analisis",
    "Ringkasan Mingguan",
    "Kinerja Wilayah",
  ]);
  expect(sectionTabs("/admin/analysis/x", "admin")).toEqual([]);
  expect(sectionTabs("/admin/settings/aturan", "superadmin")).toHaveLength(6);
  expect(sectionTabs("/admin/settings", "admin")).toEqual([]);
});
