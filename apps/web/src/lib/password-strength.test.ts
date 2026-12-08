import { expect, test } from "vitest";
import { passwordStrength } from "./password-strength";

test("rates passwords from too short to very strong", () => {
  expect(passwordStrength("abc").score).toBe(0);
  expect(passwordStrength("abcdefgh").score).toBe(1);
  expect(passwordStrength("abcdefghijkl").score).toBe(2);
  expect(passwordStrength("Abcdefgh1234").score).toBe(3);
  expect(passwordStrength("Abcd-efgh-1234").score).toBe(4);
});

test("common words and repeats stay weak", () => {
  expect(passwordStrength("Password12345!").score).toBe(1);
  expect(passwordStrength("aaaaaaaaaaaaaaaa").score).toBe(1);
});
