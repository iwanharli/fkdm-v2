import { expect, test } from "vitest";
import { aliasRegion, codeFromMxid, mxid, roomFor, roomScope, silentLoginHash } from "./rooms.ts";

test("mxid round-trips member codes on our server only", () => {
  expect(mxid("USR-00010-260107", "fkdm")).toBe("@usr-00010-260107:fkdm");
  expect(codeFromMxid("@usr-00010-260107:fkdm", "fkdm")).toBe("usr-00010-260107");
  expect(codeFromMxid("@usr-00010-260107:evil.org", "fkdm")).toBeNull();
  expect(codeFromMxid("usr:fkdm", "fkdm")).toBeNull();
});

test("aliasRegion reads the region code from v1 aliases", () => {
  expect(aliasRegion("#31.74.02-kec-setiabudi:fkdm")).toBe("31.74.02");
  expect(aliasRegion("#31.74-kota-jakarta-selatan:fkdm")).toBe("31.74");
  expect(aliasRegion("#31.74.02.1006-kel-pasar-manggis:fkdm")).toBe("31.74.02.1006");
  expect(aliasRegion("#umum:fkdm")).toBeNull();
  expect(aliasRegion(null)).toBeNull();
});

test("roomScope follows v1: own + parent + one level below", () => {
  const village = roomScope("31.74.02.1006");
  expect(village.codes).toEqual(["31.74.02", "31.74.02.1006"]);
  expect(village.includes("31.74.02.1007")).toBe(false);
  expect(village.includes("31.74")).toBe(false);

  const district = roomScope("31.74.02");
  expect(district.codes).toEqual(["31.74", "31.74.02"]);
  expect(district.includes("31.74.02.1006")).toBe(true);
  expect(district.includes("31.74.03.1001")).toBe(false);
  expect(district.includes("31")).toBe(false);

  const city = roomScope("31.74");
  expect(city.codes).toEqual(["31", "31.74"]);
  expect(city.includes("31.74.02")).toBe(true);
  expect(city.includes("31.74.02.1006")).toBe(false);

  const all = roomScope(null);
  expect(all.codes).toEqual(["31"]);
  expect(all.includes("31.71")).toBe(true);
  expect(all.includes("31.71.01")).toBe(false);
});

test("roomFor builds v1 names and aliases", () => {
  expect(roomFor("31.74", "Kota Administrasi Jakarta Selatan")).toEqual({
    name: "Kota Jakarta Selatan - 31.74",
    alias: "31.74-kota-jakarta-selatan",
    topic: "31.74 Kota Jakarta Selatan",
  });
  expect(roomFor("31.01", "Kabupaten Administrasi Kepulauan Seribu").alias).toBe(
    "31.01-kab-kepulauan-seribu",
  );
  expect(roomFor("31.74.02.1006", "Pasar Manggis").name).toBe("Kel Pasar Manggis - 31.74.02.1006");
  expect(roomFor("31", "Daerah Khusus Ibukota Jakarta").alias).toBe("31-prov-dki-jakarta");
});

test("silentLoginHash matches v1's PHP hash('sha256', userId.deviceId.ts.key)", () => {
  // printf '%s' '@a:fkdmFKDM-WEB1700000000k' | shasum -a 256
  expect(silentLoginHash("@a:fkdm", "FKDM-WEB", 1700000000, "k")).toBe(
    "c472c3cb8808aff7e8397fa467443b1923d615a82aa4be7d82527c54ed94fb3b",
  );
});
