import { describe, expect, it } from "vitest";
import { roomCovers, shareRefusal } from "./share-rules.ts";

describe("sharing a report into chat", () => {
  const own = { sensitive: false, status: "submitted", reporterId: "u1" };

  it("only reaches rooms whose region contains the report", () => {
    expect(roomCovers("31", "31.74.06.1001")).toBe(true);
    expect(roomCovers("31.74", "31.74.06.1001")).toBe(true);
    expect(roomCovers("31.74.06.1001", "31.74.06.1001")).toBe(true);
    expect(roomCovers("31.75", "31.74.06.1001")).toBe(false);
    expect(roomCovers("31.74.06.1002", "31.74.06.1001")).toBe(false);
    expect(roomCovers("31.7", "31.74.06.1001")).toBe(false);
  });

  it("lets pelapor share their own report unless rejected", () => {
    expect(shareRefusal({ id: "u1", role: "member" }, own)).toBeNull();
    expect(shareRefusal({ id: "u1", role: "member" }, { ...own, status: "accepted" })).toBeNull();
    expect(shareRefusal({ id: "u1", role: "member" }, { ...own, status: "rejected" })).toMatch(
      /ditolak/,
    );
    expect(shareRefusal({ id: "u2", role: "member" }, own)).toMatch(/sendiri/);
  });

  it("keeps pemantau out and sensitive reports in for everyone", () => {
    expect(shareRefusal({ id: "s", role: "viewer" }, own)).toMatch(/Pemantau/);
    expect(shareRefusal({ id: "s", role: "superadmin" }, { ...own, sensitive: true })).toMatch(
      /sensitif/,
    );
    expect(shareRefusal({ id: "s", role: "admin" }, { ...own, status: "rejected" })).toBeNull();
  });
});
