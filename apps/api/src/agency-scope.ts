/** The agency's region lies inside the staff member's; no region means all of Jakarta ("31"). */
export const inside = (scope: string | null, region: string | null) => {
  const r = region ?? "31";
  return !scope || r === scope || r.startsWith(`${scope}.`);
};
