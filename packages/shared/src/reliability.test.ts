import { expect, test } from "vitest";
import { reliability } from "./reliability.ts";

test("too few decisions say nothing yet", () => {
  expect(reliability(0, 0)).toBe("baru");
  expect(reliability(2, 0)).toBe("baru");
});

test("the share accepted decides the label", () => {
  expect(reliability(7, 3)).toBe("baik");
  expect(reliability(5, 5)).toBe("sedang");
  expect(reliability(1, 4)).toBe("perhatian");
});
