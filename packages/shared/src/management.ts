// Superadmin management of users and categories.
import { z } from "zod";
import { userRoles, userStatuses } from "./enums.ts";

const regionCode = z.string().regex(/^\d{2}(\.\d{2}){0,2}(\.\d{4})?$/, "Kode wilayah tidak valid");

// ---- Users ----

export const userSortFields = ["name", "code", "reports", "lastActiveAt", "createdAt"] as const;

export const usersListInput = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(userRoles).optional(),
  status: z.enum(userStatuses).optional(),
  /** Users whose region is this region or inside it. */
  regionCode: regionCode.optional(),
  sort: z.enum(userSortFields).default("createdAt"),
  desc: z.boolean().default(true),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(5).max(100).default(20),
});

export const userRow = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  role: z.enum(userRoles),
  status: z.enum(userStatuses),
  regionCode: z.string().nullable(),
  regionName: z.string().nullable(),
  reports: z.number(),
  lastActiveAt: z.date().nullable(),
  createdAt: z.date(),
  /** Signs in with an authenticator code as well as the password. */
  twoFactorEnabled: z.boolean(),
});

export const usersList = z.object({
  items: z.array(userRow),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  /** Counts per role with every other filter applied, for the role tabs. */
  roleCounts: z.record(z.enum(userRoles), z.number()),
});

const password = z.string().min(8, "Kata sandi minimal 8 karakter").max(200);
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 -]{8,20}$/, "Nomor HP tidak valid")
  .optional()
  .or(z.literal(""));

const userFields = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
  email: z.email("Email tidak valid").trim().max(200),
  phone,
  role: z.enum(userRoles),
  regionCode: regionCode.optional().or(z.literal("")),
});

export const createUserInput = userFields.extend({ password });

/** What people may change about themselves; email, role and region are set by a superadmin. */
export const profileInput = userFields.pick({ name: true, phone: true });

export const profile = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  email: z.string(),
  /** The owner proved they receive mail there (confirm link, or a linked Google account). */
  emailVerified: z.boolean(),
  phone: z.string().nullable(),
  role: z.enum(userRoles),
  regionCode: z.string().nullable(),
  /** Full name of the assigned region, city first ("Jakarta Selatan › Setiabudi"). */
  regionName: z.string().nullable(),
  createdAt: z.date(),
  /** Profile photo URL (API path), null for initials. */
  image: z.string().nullable(),
  lastActiveAt: z.date().nullable(),
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam HH:MM");

/** What a person wants to be told, and when push may ring. */
export const notificationPrefs = z.object({
  /** Staff: email for each urgent report in their region. */
  emailUrgent: z.boolean(),
  /** Pemantau: the morning summary email. */
  emailDaily: z.boolean(),
  /** Pelapor: email when their report is accepted or rejected. */
  emailReviewed: z.boolean(),
  /** No push in this window (WIB); notifications still appear in the app. */
  quiet: z.object({ enabled: z.boolean(), start: hhmm, end: hhmm }),
});
export type NotificationPrefs = z.infer<typeof notificationPrefs>;
export const DEFAULT_PREFS: NotificationPrefs = {
  emailUrgent: true,
  emailDaily: true,
  emailReviewed: true,
  quiet: { enabled: false, start: "22:00", end: "06:00" },
};
/** Stored prefs over the defaults (missing or invalid fields fall back). */
export function readPrefs(value: unknown): NotificationPrefs {
  const v = (value && typeof value === "object" ? value : {}) as Partial<NotificationPrefs>;
  const merged = { ...DEFAULT_PREFS, ...v, quiet: { ...DEFAULT_PREFS.quiet, ...v.quiet } };
  return notificationPrefs.safeParse(merged).data ?? DEFAULT_PREFS;
}
/** Whether `now` falls in the quiet window, in Jakarta time; the window may cross midnight. */
export function inQuietHours(prefs: NotificationPrefs, now = new Date()) {
  if (!prefs.quiet.enabled) return false;
  const wib = new Date(now.getTime() + 7 * 3_600_000);
  const minutes = wib.getUTCHours() * 60 + wib.getUTCMinutes();
  const at = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const start = at(prefs.quiet.start);
  const end = at(prefs.quiet.end);
  return start <= end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

/** Staff: the reviews this person made, and the queue they share. */
export const profilePerformance = z.object({
  month: z.object({ reviewed: z.number(), accepted: z.number(), rejected: z.number() }),
  all: z.object({ reviewed: z.number(), accepted: z.number(), rejected: z.number() }),
  medianHours: z.number().nullable(),
  /** Share of their reviews made within the review deadline (0-100). */
  onTimeRate: z.number().nullable(),
  weekly: z.array(z.object({ weekStart: z.string(), count: z.number() })),
  queue: z.object({ waiting: z.number(), late: z.number(), urgent: z.number() }),
});

/** Pelapor: their own reports. */
export const profileReports = z.object({
  total: z.number(),
  accepted: z.number(),
  rejected: z.number(),
  waiting: z.number(),
  urgent: z.number(),
  thisMonth: z.number(),
  /** Place among pelapor of the same city by accepted reports (null without any). */
  rank: z.number().nullable(),
  rankOf: z.number(),
});

export const profileActivity = z.object({
  items: z.array(
    z.object({
      at: z.date(),
      kind: z.string(),
      title: z.string(),
      detail: z.string().nullable(),
      url: z.string().nullable(),
    }),
  ),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

/**
 * System avatars a user can pick instead of a photo; stored in users.image as "avatar:<id>".
 * Jakarta icons first, then the FKDM robot with an accessory.
 */
export const AVATAR_PRESETS = [
  { id: "ondel-laki", label: "Ondel-ondel laki-laki" },
  { id: "ondel-perempuan", label: "Ondel-ondel perempuan" },
  { id: "elang", label: "Elang bondol" },
  { id: "monas", label: "Monas" },
  { id: "bajaj", label: "Bajaj" },
  { id: "salak", label: "Salak condet" },
  { id: "robot-helm", label: "Robot berhelm" },
  { id: "robot-peci", label: "Robot berpeci" },
  { id: "robot-koki", label: "Robot koki" },
  { id: "robot-kacamata", label: "Robot berkacamata" },
  { id: "robot-headset", label: "Robot operator" },
  { id: "robot-payung", label: "Robot berpayung" },
] as const;
export type AvatarPreset = (typeof AVATAR_PRESETS)[number]["id"];
export const avatarPresetIds = AVATAR_PRESETS.map((a) => a.id) as [AvatarPreset, ...AvatarPreset[]];

/** The preset in a stored image value, or null for a photo or none. */
export function avatarPresetOf(image: string | null | undefined): AvatarPreset | null {
  const id = image?.startsWith("avatar:") ? image.slice(7) : null;
  return (avatarPresetIds as readonly string[]).includes(id ?? "") ? (id as AvatarPreset) : null;
}

/** An email change waiting for the owner of the new address to click the link. */
export const pendingEmailChange = z.object({ newEmail: z.string(), expiresAt: z.date() });

export const emailChangeInput = z.object({
  newEmail: z.email("Format email tidak valid.").trim().toLowerCase().max(200),
  /** Required when the account has a password: proves the person at the keyboard owns it. */
  password: z.string().max(200).optional(),
});

export const profileSecurity = z.object({
  twoFactor: z.boolean(),
  passwordChangedAt: z.date().nullable(),
  /** Signed in with Google only (no password set). */
  hasPassword: z.boolean(),
  activeSessions: z.number(),
  logins: z.array(
    z.object({ at: z.date(), ip: z.string().nullable(), device: z.string().nullable() }),
  ),
});
export const updateUserInput = userFields.extend({ id: z.uuid(), status: z.enum(userStatuses) });
/** One imported row after its role label and region code are resolved; empty password means generate. */
export const importedUser = userFields.extend({ password: password.optional().or(z.literal("")) });
export const resetPasswordInput = z.object({ id: z.uuid(), password });

// ---- Categories ----

export const categoryRow = z.object({
  id: z.uuid(),
  code: z.string(),
  parentId: z.uuid().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  /** 1 for a root (Informasi Awal, Laporan Kejadian), 2 for a field, 3 for a sub-category. */
  level: z.number(),
  /** Codes from the root down to this category, for sorting as a tree and showing the path. */
  path: z.array(z.string()),
  children: z.number(),
  reports: z.number(),
});

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna harus berformat #RRGGBB");

const categoryFields = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]+(-[A-Z0-9]+)*$/, "Kode hanya huruf, angka, dan tanda hubung (mis. IA-SOS-05)")
    .max(40),
  parentId: z.uuid().nullable(),
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  color: hexColor.optional().or(z.literal("")),
  sortOrder: z.number().int().min(0).max(999),
  isActive: z.boolean(),
});

export const createCategoryInput = categoryFields;
export const updateCategoryInput = categoryFields.extend({ id: z.uuid() });

export type UserRow = z.infer<typeof userRow>;
export type Profile = z.infer<typeof profile>;
export type ProfileInput = z.input<typeof profileInput>;
export type UsersListInput = z.input<typeof usersListInput>;
export type CategoryRow = z.infer<typeof categoryRow>;
export type CreateUserInput = z.input<typeof createUserInput>;
export type UpdateUserInput = z.input<typeof updateUserInput>;
export type CategoryInput = z.input<typeof createCategoryInput>;

// ---- Bulk import ----

/** Rows read from the Excel template, as text; the server checks each row and reports per row. */
export const importUsersInput = z.object({
  rows: z
    .array(
      z.object({
        /** Row number in the sheet, used in messages. */
        row: z.number().int().min(1),
        name: z.string().max(200),
        email: z.string().max(200),
        phone: z.string().max(40),
        /** Role label from the template (Pelapor, Admin, ...) or its code (member, admin, ...). */
        role: z.string().max(40),
        /** A region code, or a template value starting with one ("31.74.02.1006 · Cipete Utara ..."). */
        region: z.string().max(200),
        /** Empty: the server generates one. */
        password: z.string().max(200),
      }),
    )
    .min(1, "File tidak berisi data")
    .max(500, "Maksimal 500 baris per impor"),
  /** Check only, save nothing. */
  dryRun: z.boolean(),
});

export const importUsersResult = z.object({
  rows: z.array(
    z.object({
      /** Row number in the sheet. */
      row: z.number(),
      errors: z.array(z.string()),
      code: z.string().optional(),
      /** Only for created accounts whose password was generated. */
      password: z.string().optional(),
    }),
  ),
  created: z.number(),
});

export type ImportUsersInput = z.input<typeof importUsersInput>;
export type ImportUsersResult = z.infer<typeof importUsersResult>;
