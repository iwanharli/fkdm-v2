import { expect, test } from "vitest";
import { type IssueFacts, parseIssueNames, templateName } from "./naming.ts";

const facts: IssueFacts = {
  key: "1",
  field: "Trantib",
  threatCategory: true,
  size: 4,
  urgent: 1,
  first: "2026-11-02",
  last: "2026-11-20",
  categories: [{ name: "Tawuran / Kekerasan Kelompok", count: 4 }],
  places: [{ name: "Kalideres", count: 3 }],
  phrases: ["tawuran pelajar"],
  excerpts: [],
};

test("the template names an issue from its numbers", () => {
  const n = templateName(facts);
  expect(n.title).toBe("Tawuran pelajar di Kalideres");
  expect(n.kind).toBe("gangguan");
  expect(n.summary).toBe(
    "4 laporan Trantib sejak 2 November di Kalideres, 1 di antaranya mendesak.",
  );
});

test("names from the model are kept only for known issues and cleaned", () => {
  const answer = JSON.stringify({
    issues: [
      {
        key: "1",
        kind: "gangguan",
        title: "Tawuran pelajar — Kalideres",
        summary: "Empat laporan.",
        actors: ["pelajar"],
        aspects: ["Ketertiban Umum"],
      },
      { key: "9", title: "Lain", summary: "Lain." },
      { key: "2", title: "" },
    ],
  });
  const names = parseIssueNames(answer, new Set(["1", "2"]));
  expect([...names.keys()]).toEqual(["1"]);
  expect(names.get("1")?.title).toBe("Tawuran pelajar, Kalideres");
  expect(names.get("1")?.aspects).toEqual(["ketertiban umum"]);
});

test("without AI, calm patrols are routine and field reports an activity", () => {
  const calm = { ...facts, urgent: 0, threatCategory: false, phrases: ["aman kondusif"] };
  expect(templateName(calm).kind).toBe("rutin");
  expect(templateName({ ...calm, phrases: ["kerja bakti"] }).kind).toBe("kegiatan");
});
