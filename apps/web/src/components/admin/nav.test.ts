import { expect, test } from "vitest";
import { activeHref, NAV, sectionTabs } from "./nav";

const items = NAV.flatMap((g) => g.items);

test("a tabbed page lights its menu entry", () => {
  expect(activeHref("/admin/map", items)).toBe("/admin/reports");
  expect(activeHref("/admin/analysis/ringkasan", items)).toBe("/admin/analysis");
  expect(activeHref("/admin/audit", items)).toBe("/admin/settings");
  expect(activeHref("/admin/reports/FK-1", items)).toBe("/admin/reports");
});

test("tabs show on the tabbed pages only, filtered by role", () => {
  expect(sectionTabs("/admin/map", "viewer").map((t) => t.label)).toEqual([
    "Daftar",
    "Peta Sebaran",
  ]);
  expect(sectionTabs("/admin/reports/FK-1", "admin")).toEqual([]);
  expect(sectionTabs("/admin/settings/aturan", "superadmin")).toHaveLength(6);
  expect(sectionTabs("/admin/settings", "admin")).toEqual([]);
});
