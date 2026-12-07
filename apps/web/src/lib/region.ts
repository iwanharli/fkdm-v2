/** A region code cut to a level's length (5 city, 8 district, 13 village), or "" if not that deep. */
export const regionAt = (code: string, length: number) =>
  code.length >= length ? code.slice(0, length) : "";

/** The region staff may not leave: their own, unless superadmin ("" = all of Jakarta). */
export const staffRegionScope = (me: { role: string; regionCode: string | null }) =>
  me.role !== "superadmin" ? (me.regionCode ?? "") : "";

/** The region to show and query: the chosen one, kept inside the staff member's scope. */
export const effectiveRegion = (chosen: string, scope: string) =>
  scope && !chosen.startsWith(scope) ? scope : chosen || scope;
