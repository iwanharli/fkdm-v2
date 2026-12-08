import { expect, test } from "vitest";
import { deviceName, isMobileUa } from "./device";

test("names common browsers and systems", () => {
  expect(
    deviceName(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    ),
  ).toBe("Chrome di macOS");
  expect(
    deviceName(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    ),
  ).toBe("Safari di iOS");
  expect(
    deviceName("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36 Edg/131.0"),
  ).toBe("Edge di Windows");
  expect(deviceName(null)).toBe("Perangkat tidak dikenal");
});

test("tells phones from computers", () => {
  expect(isMobileUa("Mozilla/5.0 (Linux; Android 14) Mobile Safari")).toBe(true);
  expect(isMobileUa("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe(false);
});
