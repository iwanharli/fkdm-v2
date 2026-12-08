// What a photo's EXIF says compared with its report, for officers judging whether it belongs.
import { distanceMeters, type LatLng } from "./geo.ts";

export type PhotoExif = {
  takenAt: Date | null;
  camera: string | null;
  location: LatLng | null;
};

/** Farther than this from the incident point counts as "taken elsewhere". */
export const PHOTO_MAX_DISTANCE_M = 1000;
const DAY = 24 * 60 * 60_000;

/**
 * Plain-language warnings for officers; empty when nothing stands out. Missing EXIF is not a
 * warning on its own (screenshots and forwarded photos lose it), only noted.
 */
export function photoWarnings(
  exif: PhotoExif | null,
  report: { location: LatLng | null; occurredAt: Date; createdAt: Date },
): string[] {
  if (!exif) return [];
  const out: string[] = [];
  if (exif.location && report.location) {
    const m = distanceMeters(exif.location, report.location);
    if (m > PHOTO_MAX_DISTANCE_M)
      out.push(`Diambil ${(m / 1000).toFixed(1).replace(".", ",")} km dari titik kejadian`);
  }
  if (exif.takenAt) {
    const before = report.occurredAt.getTime() - exif.takenAt.getTime();
    if (before > DAY) out.push(`Diambil ${Math.floor(before / DAY)} hari sebelum kejadian`);
    // An hour of slack for phone clocks that are a little off.
    if (exif.takenAt.getTime() - report.createdAt.getTime() > 60 * 60_000)
      out.push("Waktu foto setelah laporan dikirim (jam perangkat mungkin salah)");
  }
  return out;
}
