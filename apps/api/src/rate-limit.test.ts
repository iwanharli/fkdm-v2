import { expect, test, vi } from "vitest";
import { clientIp, rateLimiter } from "./rate-limit.ts";

test("blocks after max attempts in a window, then resets", () => {
  vi.useFakeTimers();
  const hit = rateLimiter(2, 1000);
  expect([hit("a"), hit("a"), hit("a")]).toEqual([false, false, true]);
  expect(hit("b")).toBe(false);
  vi.advanceTimersByTime(1001);
  expect(hit("a")).toBe(false);
  vi.useRealTimers();
});

test("reads the first forwarded address", () => {
  expect(clientIp("1.2.3.4, 10.0.0.1")).toBe("1.2.3.4");
  expect(clientIp(undefined)).toBe("local");
});
