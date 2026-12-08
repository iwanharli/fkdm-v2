import { expect, test } from "vitest";
import { splitRoomName } from "./chat-view";

test("splits region room names into name and code", () => {
  expect(splitRoomName("Kel Pasar Manggis - 31.74.02.1006")).toEqual({
    name: "Kel Pasar Manggis",
    code: "31.74.02.1006",
  });
  expect(splitRoomName("Prov DKI Jakarta - 31")).toEqual({ name: "Prov DKI Jakarta", code: "31" });
  expect(splitRoomName("Obrolan umum")).toEqual({ name: "Obrolan umum", code: null });
});
