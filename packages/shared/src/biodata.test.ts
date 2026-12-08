import { expect, test } from "vitest";
import {
  BIRTHDATE_MAX,
  biodataInput,
  isPlaceholderEmail,
  isValidNik,
  missingBiodata,
  normalizePhone,
  placeholderEmail,
  tidyName,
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

const issues = (over: Partial<typeof full>) => {
  const r = biodataInput.safeParse({ ...full, ...over });
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]));
};

test("names and birthplaces are tidied and checked", () => {
  const r = biodataInput.safeParse({
    ...full,
    name: "  BUDI   SANTOSO ",
    birthplace: "jakarta selatan",
  });
  expect(r.success && [r.data.name, r.data.birthplace]).toEqual([
    "Budi Santoso",
    "Jakarta Selatan",
  ]);
  expect(tidyName("Muhammad Aspar A.Md. Par.")).toBe("Muhammad Aspar A.Md. Par.");
  expect(tidyName("siti nur-aini")).toBe("Siti Nur-Aini");
  expect(issues({ name: "Budi123" }).name).toMatch(/hanya boleh/);
  expect(issues({ name: "@@" }).name).toBeDefined();
  expect(issues({ birthplace: "Jakarta 1" }).birthplace).toMatch(/huruf/);
});

test("email typos and the NIK's birth date and sex are caught", () => {
  expect(issues({ email: "budi@gmial.com" }).email).toMatch(/gmail\.com/);
  expect(issues({ birthdate: "1991-06-15" }).birthdate).toMatch(/NIK/);
  expect(issues({ gender: "female" }).gender).toMatch(/NIK/);
  // Women: day + 40 in the NIK.
  expect(issues({ nik: "3174025506900001", gender: "female" })).toEqual({});
});

test("minimum age is 17", () => {
  expect(issues({ birthdate: BIRTHDATE_MAX() })).not.toHaveProperty(
    "birthdate",
    "Usia minimal 17 tahun",
  );
  const younger = new Date();
  younger.setFullYear(younger.getFullYear() - 16);
  expect(issues({ birthdate: younger.toISOString().slice(0, 10) }).birthdate).toBe(
    "Usia minimal 17 tahun",
  );
});

test("stored data that breaks the format rules counts as incomplete", () => {
  expect(missingBiodata({ ...full, name: "Member 001 Jakarta Pusat" })).toEqual(["Nama lengkap"]);
  expect(missingBiodata({ ...full, email: "budi@gemail.com" })).toEqual(["Email"]);
  expect(missingBiodata({ ...full, birthdate: new Date().toISOString().slice(0, 10) })).toEqual([
    "Tanggal lahir",
  ]);
});
