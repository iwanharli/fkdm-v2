import { expect, test } from "vitest";
import {
  biodataInput,
  isPlaceholderEmail,
  isValidNik,
  missingBiodata,
  normalizePhone,
  placeholderEmail,
} from "./biodata.ts";

test("placeholder email counts as no email", () => {
  expect(placeholderEmail("B263AB")).toBe("b263ab@tanpa-email.invalid");
  expect(isPlaceholderEmail("b263ab@tanpa-email.invalid")).toBe(true);
  expect(isPlaceholderEmail("budi@mail.com")).toBe(false);
});

test("phone numbers become +62", () => {
  expect(normalizePhone("0812-3456-7890")).toBe("+6281234567890");
  expect(normalizePhone("+62 812 3456 789")).toBe("+628123456789");
  expect(normalizePhone("021-555-1234")).toBeNull();
});

test("NIK must look like a real KTP number", () => {
  expect(isValidNik("3174021506900001")).toBe(true); // DKI, 15-06-1990
  expect(isValidNik("3174025506900001")).toBe(true); // woman: day + 40
  expect(isValidNik("0074021506900001")).toBe(false); // no province 00
  expect(isValidNik("3174021513900001")).toBe(false); // month 13
  expect(isValidNik("317402150690")).toBe(false);
});

const full = {
  name: "Budi Santoso",
  email: "budi@mail.com",
  phone: "+6281234567890",
  nik: "3174021506900001",
  birthplace: "Jakarta",
  birthdate: "1990-06-15",
  gender: "male",
  regionCode: "31.74.02.1006",
};

test("missing fields are listed by label", () => {
  expect(missingBiodata(full)).toEqual([]);
  expect(missingBiodata({ ...full, email: "x@tanpa-email.invalid", nik: null })).toEqual([
    "Email",
    "NIK",
  ]);
});

test("form input is normalised and checked", () => {
  const ok = biodataInput.safeParse({
    ...full,
    phone: "0812 3456 7890",
    nik: "3174 0215 0690 0001",
    email: " Budi@Mail.com ",
  });
  expect(ok.success && ok.data).toMatchObject({
    phone: "+6281234567890",
    nik: "3174021506900001",
    email: "budi@mail.com",
  });
  const young = biodataInput.safeParse({
    ...full,
    birthdate: new Date().toISOString().slice(0, 10),
  });
  expect(young.success).toBe(false);
});
