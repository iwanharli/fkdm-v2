import { expect, test, vi } from "vitest";

vi.mock("./db.ts", () => ({ db: {} }));
const { cleanHtml } = await import("./content.ts");

test("page HTML keeps formatting and drops anything executable", () => {
  expect(
    cleanHtml('<p onclick="x()">Halo <strong>warga</strong></p><script>alert(1)</script>'),
  ).toBe("<p>Halo <strong>warga</strong></p>");
  expect(cleanHtml('<a href="javascript:alert(1)">x</a><a href="https://fkdm.id">y</a>')).toBe(
    '<a rel="noopener noreferrer">x</a><a href="https://fkdm.id" rel="noopener noreferrer">y</a>',
  );
  expect(
    cleanHtml(
      '<img src=x onerror="a()"><iframe src="//x"></iframe><h2 style="color:red">Judul</h2>',
    ),
  ).toBe("<h2>Judul</h2>");
});
