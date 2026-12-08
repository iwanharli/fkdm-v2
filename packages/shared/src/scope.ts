/** The chosen region if it lies inside the staff member's scope, else the scope itself. */
export const regionWithin = (chosen: string | undefined, scope: string | null): string | null =>
  chosen && (!scope || chosen === scope || chosen.startsWith(`${scope}.`)) ? chosen : scope;
