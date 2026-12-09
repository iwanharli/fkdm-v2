// Kept apart from geocode.ts (which opens the database) so it can be tested alone.

export type Address = {
  road?: string;
  house_number?: string;
  city_block?: string;
  quarter?: string;
};

/** "Jalan Kemang VI No. 5, RW 05" from a LocationIQ/Nominatim address; null without a road. */
export function streetText(a: Address | undefined): string | null {
  if (!a?.road) return null;
  const road = a.house_number ? `${a.road} No. ${a.house_number}` : a.road;
  const rw = [a.city_block, a.quarter].find((v) => v && /^RW\b/i.test(v));
  return rw ? `${road}, ${rw}` : road;
}
