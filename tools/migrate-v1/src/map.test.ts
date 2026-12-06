import { describe, expect, test } from "vitest";
import { buildEvents, mapRole, mapStatus, normalizeNik, parseGps } from "./map.ts";

test("maps v1 statuses and roles", () => {
  expect(mapStatus("dilaporkan")).toBe("submitted");
  expect(mapStatus("Diterima ")).toBe("accepted");
  expect(mapStatus("ditolak")).toBe("rejected");
  expect(mapStatus("aneh")).toBeNull();
  expect(mapRole("superadmin")).toBe("superadmin");
  expect(mapRole("root")).toBeNull();
});

test("parses v1 lat,lng text into an x=lng, y=lat point", () => {
  expect(parseGps("-6.16520,106.79170")).toEqual({ x: 106.7917, y: -6.1652 });
  expect(parseGps(" -6.2 , 106.8 ")).toEqual({ x: 106.8, y: -6.2 });
  expect(parseGps("abc")).toBeNull();
  expect(parseGps("-100,106")).toBeNull();
  expect(parseGps(null)).toBeNull();
});

test("normalizes NIK to digits and flags wrong lengths", () => {
  expect(normalizeNik("3273 0000 0000 0019")).toEqual({ nik: "3273000000000019", valid: true });
  expect(normalizeNik("-")).toEqual({ nik: null, valid: true });
  expect(normalizeNik("12345")).toEqual({ nik: "12345", valid: false });
});

describe("buildEvents", () => {
  const report = { reporterId: "reporter", createdAt: new Date("2026-01-01T00:00:00Z") };
  const at = (d: string) => new Date(`2026-01-${d}T00:00:00Z`);

  test("starts with created, then status changes and comments in time order", () => {
    const events = buildEvents(report, [
      {
        status: "diterima",
        title: "Laporan Diterima",
        message: "ok",
        actorId: "admin",
        createdAt: at("03"),
      },
      {
        status: "diterima",
        title: "Catatan",
        message: null,
        actorId: "admin",
        createdAt: at("04"),
      },
      { status: "dilaporkan", title: "x", message: "", actorId: "admin", createdAt: at("02") },
    ]);
    expect(events.map((e) => [e.type, e.fromStatus, e.toStatus, e.body])).toEqual([
      ["created", null, "submitted", null],
      ["comment", null, null, "x"],
      ["status_changed", "submitted", "accepted", "ok"],
      ["comment", null, null, "Catatan"],
    ]);
  });
});
