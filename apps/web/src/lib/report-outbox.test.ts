import { expect, test } from "vitest";
import { isNetworkError } from "./report-outbox";

test("only a missing answer counts as no signal, not a refusal", () => {
  expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
  expect(isNetworkError({ name: "TypeError", message: "Load failed" })).toBe(true);
  expect(isNetworkError({ code: "BAD_REQUEST", status: 400, message: "Judul minimal 5" })).toBe(
    false,
  );
  expect(isNetworkError({ code: "UNAUTHORIZED", message: "fetch" })).toBe(false);
});
