import { expect, test } from "vitest";
import { describeError, errorKind, isFinalError } from "./errors";

test("errors are told apart by what the person can do about them", () => {
  expect(errorKind(new TypeError("Failed to fetch"), true)).toBe("unreachable");
  expect(errorKind(new TypeError("Failed to fetch"), false)).toBe("offline");
  expect(errorKind({ code: "UNAUTHORIZED" }, true)).toBe("unauthorized");
  expect(errorKind({ code: "FORBIDDEN" }, true)).toBe("forbidden");
  expect(errorKind({ code: "NOT_FOUND" }, true)).toBe("notFound");
  expect(errorKind({ status: 404 }, true)).toBe("notFound");
  expect(errorKind({ code: "INTERNAL_SERVER_ERROR" }, true)).toBe("server");
  expect(errorKind(new Error("boom"), true)).toBe("server");
});

test("final errors are not retried; others offer a retry", () => {
  expect(isFinalError({ code: "FORBIDDEN" })).toBe(true);
  expect(isFinalError({ code: "INTERNAL_SERVER_ERROR" })).toBe(false);
  expect(describeError({ code: "FORBIDDEN" }, true).retry).toBe(false);
  expect(describeError(new TypeError("Failed to fetch"), true).retry).toBe(true);
});
