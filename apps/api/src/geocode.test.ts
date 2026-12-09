import { expect, test } from "vitest";
import { streetText } from "./street-text.ts";

test("street text: road, house number and RW when known", () => {
  expect(streetText({ road: "Jalan Kemang VI", city_block: "RW 05" })).toBe(
    "Jalan Kemang VI, RW 05",
  );
  expect(streetText({ road: "Jalan Kemang VI", house_number: "5" })).toBe("Jalan Kemang VI No. 5");
  expect(streetText({ road: "Jalan Kemang VI", city_block: "Blok A" })).toBe("Jalan Kemang VI");
  expect(streetText({ city_block: "RW 05" })).toBeNull();
  expect(streetText(undefined)).toBeNull();
});
