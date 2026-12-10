/**
 * Summaries are written per scope (Jakarta and each staff region), so a chosen region uses the
 * deepest scope that contains it, never wider than the caller's own.
 */
export function summaryScope(
  available: (string | null)[],
  chosen: string | null,
  own: string | null,
): string | null {
  const covers = (outer: string | null, inner: string | null) =>
    !outer || inner === outer || !!inner?.startsWith(`${outer}.`);
  const fits = available.filter((c) => covers(c, chosen) && covers(own, c));
  return fits.sort((a, b) => (b?.length ?? 0) - (a?.length ?? 0))[0] ?? own;
}
