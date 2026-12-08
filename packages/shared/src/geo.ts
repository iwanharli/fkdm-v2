// Small spherical-earth helpers shared by web, mobile and API (accurate to well under 1 m at a few hundred metres).
export type LatLng = { lat: number; lng: number };

const R = 6_371_008.8; // mean Earth radius, metres
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in metres (haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b, degrees clockwise from north. */
export function bearingDegrees(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Point reached from `from` after `meters` along `bearing`. */
export function destination(from: LatLng, bearing: number, meters: number): LatLng {
  const d = meters / R;
  const b = rad(bearing);
  const lat1 = rad(from.lat);
  const lng1 = rad(from.lng);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(b) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: deg(lat2), lng: ((deg(lng2) + 540) % 360) - 180 };
}

/** Keeps `point` within `radius` metres of `center` by pulling it onto the circle's edge. */
export function clampToRadius(center: LatLng, point: LatLng, radius: number): LatLng {
  return distanceMeters(center, point) <= radius
    ? point
    : destination(center, bearingDegrees(center, point), radius);
}

/** Polygon ring approximating a circle, for drawing on a map. */
export function circleRing(center: LatLng, radius: number, steps = 64): [number, number][] {
  const ring = Array.from({ length: steps }, (_, i) => {
    const p = destination(center, (i / steps) * 360, radius);
    return [p.lng, p.lat] as [number, number];
  });
  return [...ring, ring[0] as [number, number]];
}
