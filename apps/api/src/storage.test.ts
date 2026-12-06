import { expect, test } from "vitest";
import { sniffType } from "./storage.ts";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);

test("detects file types from their content", () => {
  expect(sniffType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
  expect(sniffType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
  expect(sniffType(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))).toBe(
    "image/webp",
  );
  expect(sniffType(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe("application/pdf");
});

test("rejects other content even with an allowed name", () => {
  expect(sniffType(new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
  expect(sniffType(bytes(0x4d, 0x5a))).toBeNull(); // Windows executable
});
