import { expect, test } from "vitest";
import { passwordHasher } from "./password.ts";

// Generated with PHP password_hash(..., PASSWORD_BCRYPT), as Laravel v1 stores it.
const v1Hash = "$2y$10$eYNr3ok8cFp/rvCGZGAsVu8ZuqG2TzuyzwUh2VQDu31tGZLmCN/dy";

test("verifies v1 Laravel bcrypt hashes", async () => {
  expect(await passwordHasher.verify({ hash: v1Hash, password: "rahasia-lama-123" })).toBe(true);
  expect(await passwordHasher.verify({ hash: v1Hash, password: "salah" })).toBe(false);
});

test("hashes new passwords with scrypt and verifies them", async () => {
  const hash = await passwordHasher.hash("rahasia-baru-456");
  expect(hash.startsWith("$2")).toBe(false);
  expect(await passwordHasher.verify({ hash, password: "rahasia-baru-456" })).toBe(true);
  expect(await passwordHasher.verify({ hash, password: "salah" })).toBe(false);
});
