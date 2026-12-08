// Single source for enum values: database enums, API validation and UI all use these.
export const userRoles = ["member", "admin", "superadmin", "viewer"] as const;
/** Roles that may use the staff panel. Viewers (pemantau) can read but not review. */
export const staffRoles = ["admin", "superadmin", "viewer"] as const;
export const userStatuses = ["active", "suspended"] as const;
export const genders = ["male", "female"] as const;

export const reportStatuses = ["submitted", "accepted", "rejected"] as const;
export const reportUrgencies = ["normal", "high"] as const;
export const reportEventTypes = [
  "created",
  "comment",
  "status_changed",
  "assigned",
  "unassigned",
] as const;

export const notificationChannels = ["email", "push", "in_app"] as const;
export const deliveryStatuses = ["pending", "sent", "failed"] as const;
export const aiSummaryStatuses = ["ready", "error", "not_configured"] as const;
export const devicePlatforms = ["android", "ios"] as const;

export type UserRole = (typeof userRoles)[number];

export const isStaff = (role: string): boolean => (staffRoles as readonly string[]).includes(role);

/**
 * Volunteers placed above a village (city or district coordinators, v1's "has children"): they
 * see the reports of their region and can tag volunteers to follow one up.
 */
export const isCoordinator = (user: { role: string; regionCode?: string | null }): boolean =>
  user.role === "member" && !!user.regionCode && user.regionCode.length < 13;
export type ReportStatus = (typeof reportStatuses)[number];
