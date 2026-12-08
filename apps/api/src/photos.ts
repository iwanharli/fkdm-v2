// Photos as evidence: the upload is stored untouched (hash and EXIF recorded); everyone sees a
// watermarked copy without metadata (display-photo.ts makes and caches it).
import { createHash } from "node:crypto";
import exifReader from "exif-reader";
import sharp from "sharp";

export type StoredExif = {
  takenAt: string | null;
  camera: string | null;
  lat: number | null;
  lng: number | null;
};

export const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

const dms = (v?: number[], ref?: string) => {
  if (!v || v.length < 3) return null;
  const deg = (v[0] ?? 0) + (v[1] ?? 0) / 60 + (v[2] ?? 0) / 3600;
  return ref === "S" || ref === "W" ? -deg : deg;
};

/**
 * Time taken, camera and GPS position from a photo's EXIF; null for files without any (PDFs,
 * screenshots, photos forwarded through chat apps).
 */
export async function readExif(bytes: Uint8Array): Promise<StoredExif | null> {
  const meta = await sharp(bytes)
    .metadata()
    .catch(() => null);
  if (!meta?.exif) return null;
  let tags: ReturnType<typeof exifReader>;
  try {
    tags = exifReader(meta.exif);
  } catch {
    return null;
  }
  // exif-reader reads the local clock time as UTC; take the recorded offset off, else assume WIB.
  // shortcut: phones without OffsetTimeOriginal are assumed to be on WIB (all FKDM reporters are).
  const raw = tags.Photo?.DateTimeOriginal ?? tags.Image?.DateTime;
  const offset = /^([+-])(\d\d):(\d\d)$/.exec(tags.Photo?.OffsetTimeOriginal ?? "+07:00");
  const offsetMs = offset
    ? (offset[1] === "-" ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3])) * 60_000
    : 7 * 3_600_000;
  const takenAt =
    raw instanceof Date && !Number.isNaN(raw.getTime()) ? new Date(raw.getTime() - offsetMs) : null;
  const make = tags.Image?.Make?.trim();
  const model = tags.Image?.Model?.trim();
  const camera = model
    ? make && !model.startsWith(make)
      ? `${make} ${model}`
      : model
    : make || null;
  const lat = dms(tags.GPSInfo?.GPSLatitude, tags.GPSInfo?.GPSLatitudeRef);
  const lng = dms(tags.GPSInfo?.GPSLongitude, tags.GPSInfo?.GPSLongitudeRef);
  const gps = lat !== null && lng !== null && !(lat === 0 && lng === 0);
  if (!takenAt && !camera && !gps) return null;
  return {
    takenAt: takenAt?.toISOString() ?? null,
    camera: camera ?? null,
    lat: gps ? lat : null,
    lng: gps ? lng : null,
  };
}

const LOGO = new URL("../../web/public/logo-fkdm-dki.png", import.meta.url).pathname;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const wib = (d: Date) =>
  `${d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "")} WIB`;

/** The label printed on a photo: report code, time of the incident and its village. */
export type PhotoLabel = { code: string; occurredAt: Date; place: string | null };

/**
 * The display copy: upright, at most 2000 px, WebP, no metadata, with a navy band (logo,
 * "FKDM DKI Jakarta", code, time, village) and a faint diagonal "FKDM JAKARTA" across the photo.
 */
export async function watermark(bytes: Uint8Array, label: PhotoLabel): Promise<Buffer> {
  const base = await sharp(bytes)
    .rotate()
    .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = base.info;
  const band = Math.round(Math.max(44, Math.min(w, h) * 0.075));
  const pad = Math.round(band * 0.32);
  const fontMax = Math.round(band * 0.34);
  const logoH = Math.round(band * 0.72);
  // One "FKDM JAKARTA" per tile, with room around it so the words never run together.
  const tile = Math.round(Math.max(w, h) / 3.6);
  const mark = Math.round(tile * 0.062);
  // En spaces: SVG collapses ordinary ones.
  const info = [label.code, wib(label.occurredAt), label.place]
    .filter(Boolean)
    .join("\u2002·\u2002");
  const textX = pad + Math.round(logoH * 0.85) + pad;
  // Narrow (portrait) photos: shrink the text until the whole line fits in the band.
  // shortcut: width estimated at 0.6 em per character; a real text measure is not available here.
  const chars = `FKDM DKI Jakarta · ${info}`.length;
  const font = Math.max(10, Math.min(fontMax, Math.floor((w - textX - pad) / (chars * 0.6))));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs>
    <pattern id="p" width="${tile}" height="${Math.round(tile * 0.5)}" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
      <text x="${Math.round(tile * 0.06)}" y="${Math.round(tile * 0.2)}" font-family="DejaVu Sans, Noto Sans, Helvetica, Arial, sans-serif" font-weight="700" font-size="${mark}" letter-spacing="${Math.round(mark * 0.18)}" fill="#ffffff" fill-opacity="0.12" stroke="#0b1736" stroke-opacity="0.07" stroke-width="1">FKDM JAKARTA</text>
    </pattern>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0b1736" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#0b1736" stop-opacity="0.72"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h - band}" fill="url(#p)"/>
  <rect y="${h - band}" width="${w}" height="${band}" fill="url(#g)"/>
  <rect y="${h - band}" width="${w}" height="${Math.max(2, Math.round(band * 0.05))}" fill="#f5b82e"/>
  <text x="${textX}" y="${h - band / 2 + font * 0.36}" font-family="DejaVu Sans, Noto Sans, Helvetica, Arial, sans-serif" font-size="${font}" fill="#ffffff">
    <tspan font-weight="700" fill="#f5b82e">FKDM DKI Jakarta</tspan><tspan dx="${Math.round(font * 0.5)}" fill-opacity="0.9">·\u2002${esc(info)}</tspan>
  </text>
</svg>`;
  const logo = await sharp(LOGO).resize({ height: logoH }).toBuffer();
  return sharp(base.data)
    .composite([
      { input: Buffer.from(svg), top: 0, left: 0 },
      { input: logo, top: h - band + Math.round((band - logoH) / 2) + 1, left: pad },
    ])
    .webp({ quality: 82 })
    .toBuffer();
}

/** One EXIF group as shown to admins: an Indonesian title and readable rows. */
export type ExifGroup = { title: string; rows: { tag: string; label: string; value: string }[] };

const GROUPS: [key: string, title: string][] = [
  ["Image", "Perangkat & gambar"],
  ["Photo", "Pengambilan foto"],
  ["GPSInfo", "Lokasi GPS"],
  ["Iop", "Interoperabilitas"],
  ["Thumbnail", "Gambar mini"],
];

const LABELS: Record<string, string> = {
  Make: "Merek",
  Model: "Model",
  Software: "Perangkat lunak",
  DateTime: "Waktu diubah",
  DateTimeOriginal: "Waktu diambil",
  DateTimeDigitized: "Waktu didigitalkan",
  OffsetTimeOriginal: "Zona waktu",
  Orientation: "Orientasi",
  ColorSpace: "Ruang warna",
  ExposureProgram: "Program pencahayaan",
  MeteringMode: "Mode pengukuran cahaya",
  SceneCaptureType: "Jenis adegan",
  DigitalZoomRatio: "Zoom digital",
  ImageUniqueID: "ID gambar",
  ImageWidth: "Lebar",
  ImageLength: "Tinggi",
  PixelXDimension: "Lebar (piksel)",
  PixelYDimension: "Tinggi (piksel)",
  ExposureTime: "Waktu pencahayaan",
  FNumber: "Bukaan",
  ISOSpeedRatings: "ISO",
  PhotographicSensitivity: "ISO",
  FocalLength: "Panjang fokus",
  FocalLengthIn35mmFilm: "Panjang fokus (setara 35 mm)",
  Flash: "Lampu kilat",
  LensMake: "Merek lensa",
  LensModel: "Lensa",
  WhiteBalance: "White balance",
  ExposureBiasValue: "Kompensasi pencahayaan",
  GPSLatitude: "Lintang",
  GPSLongitude: "Bujur",
  GPSAltitude: "Ketinggian",
  GPSTimeStamp: "Waktu GPS (UTC)",
  GPSDateStamp: "Tanggal GPS",
  GPSImgDirection: "Arah kamera",
  GPSSpeed: "Kecepatan",
  GPSProcessingMethod: "Metode lokasi",
};

// File-format bookkeeping that says nothing about the photo itself.
const HIDDEN = new Set([
  "ExifTag",
  "GPSTag",
  "InteroperabilityTag",
  "ExifVersion",
  "FlashpixVersion",
  "ComponentsConfiguration",
  "YCbCrPositioning",
  "XResolution",
  "YResolution",
  "ResolutionUnit",
  "JPEGInterchangeFormat",
  "JPEGInterchangeFormatLength",
  "MakerNote",
]);

const ORIENTATION: Record<number, string> = {
  1: "Normal",
  3: "Terbalik (180°)",
  6: "Diputar 90° searah jarum jam",
  8: "Diputar 90° berlawanan jarum jam",
};

const num = (v: number) =>
  Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4))).replace(".", ",");

function formatTag(
  group: string,
  tag: string,
  v: unknown,
  tags: Record<string, unknown>,
): string | null {
  if (v === null || v === undefined) return null;
  if (Buffer.isBuffer(v)) {
    // Some phones store text as bytes; binary blobs (maker notes) are only sized.
    const text = v
      .toString("latin1")
      .replace(/^(ASCII|UNICODE)\0+/, "")
      .replace(/\0+$/, "");
    return /^[\x20-\x7e]{1,120}$/.test(text) ? text : `(data biner ${v.length} byte)`;
  }
  // EXIF clock times are the phone's local time, read as UTC: show them as written.
  if (v instanceof Date)
    return Number.isNaN(v.getTime())
      ? null
      : v
          .toLocaleString("id-ID", { timeZone: "UTC", dateStyle: "medium", timeStyle: "medium" })
          .replace(",", "");
  if (
    group === "GPSInfo" &&
    (tag === "GPSLatitude" || tag === "GPSLongitude") &&
    Array.isArray(v)
  ) {
    const deg = dms(v as number[], tags[`${tag}Ref`] as string | undefined);
    return deg === null ? null : num(deg);
  }
  if (Array.isArray(v))
    return v.map((x) => (typeof x === "number" ? num(x) : String(x))).join(", ");
  if (typeof v === "number") {
    if (tag === "ExposureTime") return v >= 1 ? `${num(v)} s` : `1/${Math.round(1 / v)} s`;
    if (tag === "FNumber") return `f/${num(v)}`;
    if (tag === "FocalLength" || tag === "FocalLengthIn35mmFilm") return `${num(v)} mm`;
    if (tag === "GPSAltitude") return `${num(v)} m`;
    if (tag === "Flash") return v & 1 ? "Menyala" : "Tidak menyala";
    if (tag === "Orientation") return ORIENTATION[v] ?? num(v);
    if (tag === "ColorSpace") return v === 1 ? "sRGB" : "Tidak dikalibrasi";
    return num(v);
  }
  return String(v).trim() || null;
}

/** Every EXIF tag of a photo, grouped and readable, for admins; empty when it has none. */
export async function exifTable(bytes: Uint8Array): Promise<ExifGroup[]> {
  const meta = await sharp(bytes)
    .metadata()
    .catch(() => null);
  if (!meta?.exif) return [];
  let parsed: Record<string, Record<string, unknown> | undefined>;
  try {
    parsed = exifReader(meta.exif) as unknown as typeof parsed;
  } catch {
    return [];
  }
  const groups: ExifGroup[] = [];
  for (const [key, title] of GROUPS) {
    const tags = parsed[key];
    if (!tags) continue;
    const rows = Object.entries(tags)
      .filter(([tag]) => !HIDDEN.has(tag) && (!tag.endsWith("Ref") || !(tag.slice(0, -3) in tags)))
      .map(([tag, v]) => ({ tag, label: LABELS[tag] ?? tag, value: formatTag(key, tag, v, tags) }))
      .filter((r): r is { tag: string; label: string; value: string } => r.value !== null);
    if (rows.length) groups.push({ title, rows });
  }
  return groups;
}
