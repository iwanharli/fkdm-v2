/** The chosen region if it lies inside the staff member's scope, else the scope itself. */
export const regionWithin = (chosen: string | undefined, scope: string | null): string | null =>
  chosen && (!scope || chosen === scope || chosen.startsWith(`${scope}.`)) ? chosen : scope;

/** Who may know who sent a sensitive report: superadmins and province-wide admins. */
export const seesSensitive = (user: { role: string; regionCode?: string | null }) =>
  user.role === "superadmin" ||
  (user.role === "admin" && (!user.regionCode || user.regionCode.length <= 2));
