import { describe, expect, it } from "vitest";
import { auditDetails } from "./audit-labels.ts";

describe("auditDetails", () => {
  it("names known keys, skips empty values and shortens only when asked", () => {
    const meta = { rows: 3, photos: false, filters: { q: "banjir rob" }, empty: "" };
    expect(auditDetails(meta)).toBe('baris: 3 · foto: tidak · filter: {"q":"banjir rob"}');
    expect(auditDetails(meta, 5)).toBe('baris: 3 · foto: tidak · filter: {"q":…');
  });
});
