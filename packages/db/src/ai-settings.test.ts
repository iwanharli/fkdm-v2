import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./ai-settings.ts";

describe("secret box", () => {
  it("round-trips and fails closed on tampering or another secret", () => {
    process.env.BETTER_AUTH_SECRET = "test-secret-a";
    const enc = encryptSecret("sk-abc123");
    expect(enc).not.toContain("sk-abc123");
    expect(decryptSecret(enc)).toBe("sk-abc123");
    const raw = Buffer.from(enc, "base64");
    raw[raw.length - 1] = (raw[raw.length - 1] ?? 0) ^ 1;
    expect(decryptSecret(raw.toString("base64"))).toBeNull();
    process.env.BETTER_AUTH_SECRET = "test-secret-b";
    expect(decryptSecret(enc)).toBeNull();
  });
});
