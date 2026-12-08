import { expect, test } from "vitest";
import { keywordTokens, redactText, topPhrases } from "./keywords.ts";

test("tokens drop filler, punctuation, numbers and short words", () => {
  expect(keywordTokens("Pada hari Senin, jalan RUSAK di RT 05 dan banjir 30 cm!")).toEqual([
    "jalan",
    "rusak",
    "banjir",
  ]);
});

test("phrases count once per report, need two reports, keep the dominant tag", () => {
  const out = topPhrases(
    [
      { text: "Jalan rusak parah, jalan rusak lagi", tag: "INF" },
      { text: "Ada jalan rusak dekat sekolah", tag: "INF" },
      { text: "Jalan rusak di pasar", tag: "KEJ" },
      { text: "Tawuran pelajar dekat sekolah", tag: "KEJ" },
    ],
    5,
  );
  expect(out[0]).toEqual({ phrase: "jalan rusak", count: 3, tag: "INF" });
  expect(out.find((p) => p.phrase === "dekat sekolah")?.count).toBe(2);
  expect(out.some((p) => p.phrase === "rusak parah")).toBe(false);
});

test("redaction hides phones and emails and shortens", () => {
  expect(redactText("Hubungi 081234567890 atau a.b@contoh.id  segera")).toBe(
    "Hubungi [nomor] atau [email] segera",
  );
  expect(redactText("x".repeat(10), 4)).toBe("xxxx…");
});
