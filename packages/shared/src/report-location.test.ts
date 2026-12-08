import { expect, test } from "vitest";
import { createReportInput } from "./contract.ts";
import { destination } from "./geo.ts";

const me = { lat: -6.2088, lng: 106.8456 };
const base = {
  categoryId: "01a24c7d-f238-7ccc-82ea-1c520306bad9",
  title: "Tawuran pelajar",
  description: "Sekelompok pelajar berkumpul membawa senjata tajam.",
  occurredAt: new Date(Date.now() - 60_000),
  locationText: "Jl. Galunggung",
  urgency: "normal" as const,
  attachments: [],
};
const fix = (over: Partial<{ accuracy: number; capturedAt: Date }> = {}) => ({
  ...me,
  accuracy: 12,
  capturedAt: new Date(),
  ...over,
});
const messages = (input: unknown) => {
  const r = createReportInput.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

test("accepts an incident point within 300 m of a fresh, precise fix", () => {
  expect(
    messages({ ...base, reporterLocation: fix(), location: destination(me, 90, 290) }),
  ).toEqual([]);
});

test("rejects points further than 300 m", () => {
  expect(
    messages({ ...base, reporterLocation: fix(), location: destination(me, 90, 320) }),
  ).toEqual(["Titik kejadian maksimal 300 m dari posisi Anda."]);
});

test("rejects imprecise or stale GPS and missing locations", () => {
  expect(messages({ ...base, reporterLocation: fix({ accuracy: 900 }), location: me })[0]).toMatch(
    /Akurasi GPS 900 m/,
  );
  expect(
    messages({
      ...base,
      reporterLocation: fix({ capturedAt: new Date(Date.now() - 3 * 60_000) }),
      location: me,
    })[0],
  ).toMatch(/lebih dari 2 menit/);
  expect(messages({ ...base, reporterLocation: null, location: me })).toContain(
    "Aktifkan lokasi perangkat Anda",
  );
  expect(messages({ ...base, reporterLocation: fix(), location: null })).toContain(
    "Tentukan titik kejadian di peta",
  );
});
