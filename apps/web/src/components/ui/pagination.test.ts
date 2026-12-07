import { expect, test } from "vitest";
import { pageItems } from "./pagination.tsx";

test("shows every page when there are few", () => {
  expect(pageItems(1, 1)).toEqual([1]);
  expect(pageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test("keeps first, last and neighbours with gaps", () => {
  expect(pageItems(1, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
  expect(pageItems(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
  expect(pageItems(20, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  expect(pageItems(4, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
  expect(pageItems(5, 20)).toEqual([1, "gap", 4, 5, 6, "gap", 20]);
  expect(pageItems(17, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  expect(pageItems(4, 8)).toEqual([1, 2, 3, 4, 5, "gap", 8]);
});
