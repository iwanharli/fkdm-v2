import { expect, test } from "vitest";
import {
  biodataInput,
  birthplaceFromNik,
  isPlaceholderEmail,
  isValidNik,
  missingBiodata,
  nikInfo,
  normalizePhone,
  placeholderEmail,
  searchBirthplaces,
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
  birthplace: "Kota Jakarta Selatan",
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
});

const issues = (over: Partial<typeof full>) => {
  const r = biodataInput.safeParse({ ...full, ...over });
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]));
};

test("names and birthplaces are tidied and checked", () => {
  const r = biodataInput.safeParse({
    ...full,
    name: "  BUDI   SANTOSO ",
    birthplace: "kota  jakarta selatan",
  });
  expect(r.success && [r.data.name, r.data.birthplace]).toEqual([
    "Budi Santoso",
    "Kota Jakarta Selatan",
  ]);
  expect(tidyName("Muhammad Aspar A.Md. Par.")).toBe("Muhammad Aspar A.Md. Par.");
  expect(tidyName("siti nur-aini")).toBe("Siti Nur-Aini");
  expect(issues({ name: "Budi123" }).name).toMatch(/hanya boleh/);
  expect(issues({ name: "@@" }).name).toBeDefined();
  expect(issues({ birthplace: "Jakarta 1" }).birthplace).toBe("Pilih tempat lahir dari daftar");
});

test("email typos are caught; birth date and sex come from the NIK", () => {
  expect(issues({ email: "budi@gmial.com" }).email).toMatch(/gmail\.com/);
  // Typed values are ignored: the NIK decides.
  const r = biodataInput.safeParse({
    ...full,
    nik: "3174025506900001",
    birthdate: "2001-01-01",
    gender: "male",
  });
  expect(r.success && [r.data.birthdate, r.data.gender]).toEqual(["1990-06-15", "female"]);
  expect(nikInfo("3174021506900001")).toMatchObject({
    birthdate: "1990-06-15",
    gender: "male",
    district: "31.74.02",
    provinceName: "Daerah Khusus Ibukota Jakarta",
  });
  expect(nikInfo("3174023102900001")).toBeNull(); // 31 February
  expect(nikInfo("0074021506900001")).toBeNull(); // no province 00
  expect(missingBiodata({ ...full, gender: "female" })).toEqual(["Jenis kelamin"]);
});

test("minimum age is 17, read from the NIK", () => {
  const yy = String((new Date().getFullYear() - 16) % 100).padStart(2, "0");
  expect(issues({ nik: `31740215${"06"}${yy}0001` }).nik).toBe(
    "Usia minimal 17 tahun (menurut NIK)",
  );
});

test("stored data that breaks the format rules counts as incomplete", () => {
  expect(missingBiodata({ ...full, name: "Member 001 Jakarta Pusat" })).toEqual(["Nama lengkap"]);
  expect(missingBiodata({ ...full, email: "budi@gemail.com" })).toEqual(["Email"]);
  expect(missingBiodata({ ...full, birthdate: new Date().toISOString().slice(0, 10) })).toEqual([
    "Tanggal lahir",
  ]);
});

test("with Google verification an unverified email is not enough", () => {
  expect(missingBiodata({ ...full, emailVerified: false }, { verifiedEmail: true })).toEqual([
    "Email",
  ]);
  expect(missingBiodata({ ...full, emailVerified: true }, { verifiedEmail: true })).toEqual([]);
  expect(missingBiodata({ ...full, emailVerified: false })).toEqual([]);
  // The form may leave the email empty when it comes from Google.
  expect(biodataInput.safeParse({ ...full, email: "" }).success).toBe(true);
});

test("birthplaces come from the kabupaten/kota list", () => {
  expect(birthplaceFromNik("3273011208850002")).toBe("Kota Bandung");
  expect(birthplaceFromNik("3174021506900001")).toBe("Kota Jakarta Selatan");
  const names = searchBirthplaces("bandung").map((b) => b.name);
  expect(names.slice(0, 2).sort()).toEqual(["Kabupaten Bandung", "Kota Bandung"]);
  expect(names).toContain("Kabupaten Bandung Barat");
  expect(searchBirthplaces("kab bogor")[0]?.name).toBe("Kabupaten Bogor");
  expect(searchBirthplaces("luar")[0]?.name).toBe("Luar Indonesia");
  expect(issues({ birthplace: "Luar Indonesia" })).toEqual({});
});
