import sharp from "sharp";
import { expect, test } from "vitest";
import { exifTable, readExif, sha256, watermark } from "./photos.ts";

const photo = (exif?: Parameters<ReturnType<typeof sharp>["withExif"]>[0]) => {
  const img = sharp({ create: { width: 1200, height: 900, channels: 3, background: "#7a8fa6" } });
  return (exif ? img.withExif(exif) : img).jpeg().toBuffer();
};

test("reads time (WIB unless an offset is recorded), camera and GPS", async () => {
  const exif = await readExif(
    await photo({
      IFD0: { Make: "samsung", Model: "SM-A515F", DateTime: "2026:12:06 16:02:11" },
      IFD3: {
        GPSLatitudeRef: "S",
        GPSLatitude: "6/1 15/1 4200/100",
        GPSLongitudeRef: "E",
        GPSLongitude: "106/1 48/1 5400/100",
      },
    }),
  );
  expect(exif?.takenAt).toBe("2026-12-06T09:02:11.000Z");
  expect(exif?.camera).toBe("samsung SM-A515F");
  expect(exif?.lat).toBeCloseTo(-6.2617, 3);
  expect(exif?.lng).toBeCloseTo(106.815, 3);
});

test("a photo without EXIF gives null", async () => {
  expect(await readExif(await photo())).toBeNull();
});

test("the watermarked copy is a WebP of the same shape, capped at 2000 px", async () => {
  const out = await watermark(await photo(), {
    code: "FK-TEST-0001",
    occurredAt: new Date("2026-12-06T09:04:00Z"),
    place: "Kel. Bangka & Sekitarnya",
  });
  const meta = await sharp(out).metadata();
  expect(meta.format).toBe("webp");
  expect([meta.width, meta.height]).toEqual([1200, 900]);
  expect(meta.exif).toBeUndefined();
  expect(sha256(new Uint8Array([1, 2, 3]))).toHaveLength(64);
});

test("the full EXIF table is grouped, labelled and readable", async () => {
  const groups = await exifTable(
    await photo({
      IFD0: { Make: "samsung", Model: "SM-A515F" },
      IFD2: { ExposureTime: "1/100", FNumber: "18/10", FocalLength: "43/10" },
      IFD3: { GPSLatitudeRef: "S", GPSLatitude: "6/1 15/1 4200/100" },
    }),
  );
  const all = Object.fromEntries(groups.flatMap((g) => g.rows.map((r) => [r.label, r.value])));
  expect(groups.map((g) => g.title)).toContain("Lokasi GPS");
  expect(all.Merek).toBe("samsung");
  expect(all["Waktu pencahayaan"]).toBe("1/100 s");
  expect(all.Bukaan).toBe("f/1,8");
  expect(all["Panjang fokus"]).toBe("4,3 mm");
  expect(all.Lintang).toBe("-6,2617");
  expect(await exifTable(await photo())).toEqual([]);
});
