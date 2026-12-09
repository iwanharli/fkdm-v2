import { expect, test } from "vitest";
import { createReportInput, locationIssues, needsOnSite } from "./contract.ts";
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
const onSite = (location: typeof me, reporter = fix()) =>
  locationIssues({ location, reporterLocation: reporter }, true).map((i) => i.message);

test("only early information (IA) may be reported away from the spot", () => {
  expect(needsOnSite("IA")).toBe(false);
  expect(needsOnSite("LK")).toBe(true);
  expect(needsOnSite(null)).toBe(true);
});

test("incident reports: within 300 m of a precise fix", () => {
  expect(onSite(destination(me, 90, 290))).toEqual([]);
  expect(onSite(destination(me, 90, 320))).toEqual([
    "Titik kejadian maksimal 300 m dari posisi Anda.",
  ]);
  expect(onSite(me, fix({ accuracy: 900 }))[0]).toMatch(/Akurasi GPS 900 m/);
});

test("early information: anywhere, any accuracy, but the reporter's position is still fresh", () => {
  expect(
    messages({
      ...base,
      reporterLocation: fix({ accuracy: 900 }),
      location: destination(me, 90, 8000),
    }),
  ).toEqual([]);
  expect(
    messages({
      ...base,
      reporterLocation: fix({ capturedAt: new Date(Date.now() - 6 * 60_000) }),
      location: me,
    })[0],
  ).toMatch(/lebih dari 5 menit/);
});

test("both positions are required", () => {
  expect(messages({ ...base, reporterLocation: null, location: me })).toContain(
    "Aktifkan lokasi perangkat Anda",
  );
  expect(messages({ ...base, reporterLocation: fix(), location: null })).toContain(
    "Tentukan titik kejadian di peta",
  );
});

test("a report queued without signal: GPS age counts to when Kirim was pressed", () => {
  const sentAt = new Date(Date.now() - 3 * 60 * 60_000);
  const reporter = fix({ capturedAt: new Date(sentAt.getTime() - 60_000) });
  const input = { ...base, location: me, reporterLocation: reporter, sentAt };
  expect(messages(input)).toEqual([]);
  expect(messages({ ...input, sentAt: undefined })[0]).toMatch(/lebih dari 5 menit/);
  expect(messages({ ...input, sentAt: new Date(Date.now() - 25 * 60 * 60_000) })[0]).toMatch(
    /tertunda lebih dari 24 jam/,
  );
});
