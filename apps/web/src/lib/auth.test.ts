import { expect, test } from "vitest";
import { homeFor, staffPathFor } from "./auth.ts";

test("members land on the report form, staff on the admin panel", () => {
  expect(homeFor("member", null)).toBe("/reports/new");
  expect(homeFor("admin", null)).toBe("/admin");
  expect(homeFor("viewer", null)).toBe("/admin");
});

test("honours a local next path", () => {
  expect(homeFor("member", "/reports/new?x=1")).toBe("/reports/new?x=1");
  expect(homeFor("superadmin", "/admin/reports")).toBe("/admin/reports");
});

test("ignores next paths that leave the site or the member's area", () => {
  expect(homeFor("member", "https://evil.example")).toBe("/reports/new");
  expect(homeFor("member", "//evil.example")).toBe("/reports/new");
  expect(homeFor("member", "/\\evil.example")).toBe("/reports/new");
  expect(homeFor("admin", "javascript:alert(1)")).toBe("/admin");
  expect(homeFor("member", "/admin")).toBe("/reports/new");
});

test("staff opening a pelapor page go to the same place in the panel", () => {
  expect(staffPathFor("/reports/FK-1")).toBe("/admin/reports/FK-1");
  expect(staffPathFor("/reports/new")).toBe("/admin");
  expect(staffPathFor("/reports")).toBe("/admin");
  expect(staffPathFor("/chat/gagal")).toBe("/admin/chat/gagal");
  expect(staffPathFor("/notifications")).toBe("/admin/notifications");
  expect(staffPathFor("/profile")).toBe("/admin/profile");
});
