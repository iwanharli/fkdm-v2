import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { gender, userRole, userStatus } from "./enums.ts";
import { regions } from "./regions.ts";
import { citext, createdAt, id, updatedAt } from "./types.ts";

export const userCodeSeq = pgSequence("user_code_seq", { startWith: 1 });

/**
 * Accounts. Columns id, name, email, email_verified, image, created_at and updated_at
 * are required by Better Auth; the rest are FKDM fields.
 */
export const users = pgTable(
  "users",
  {
    id: id(),
    // Member number shown to people. Migrated v1 users keep their USR-xxxxx-yymmdd code.
    code: text()
      .notNull()
      .unique()
      .default(sql`'USR-' || lpad(nextval('user_code_seq')::text, 6, '0')`),
    name: text().notNull(),
    email: citext().notNull().unique(),
    emailVerified: boolean().notNull().default(false),
    phone: text().unique(),
    image: text(),
    role: userRole().notNull().default("member"),
    status: userStatus().notNull().default("active"),
    regionCode: text().references(() => regions.code),
    lastActiveAt: timestamp({ withTimezone: true }),
    /** Better Auth two-factor plugin: TOTP required at sign-in. */
    twoFactorEnabled: boolean().notNull().default(false),
    /** Notification preferences (email kinds, push quiet hours); null = defaults. */
    prefs: jsonb(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index().on(t.regionCode),
    index("users_name_trgm_idx").using("gin", sql`${t.name} gin_trgm_ops`),
  ],
);

/** Personal data, kept apart so access can be limited and audited. */
export const memberProfiles = pgTable(
  "member_profiles",
  {
    userId: uuid()
      .primaryKey()
      .references(() => users.id, { onDelete: "restrict" }),
    nik: text(),
    birthplace: text(),
    birthdate: date(),
    gender: gender(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.nik)],
);

// ---- Better Auth tables ----

/** TOTP secret and hashed backup codes (Better Auth two-factor plugin). */
export const twoFactors = pgTable(
  "two_factors",
  {
    id: id(),
    secret: text().notNull(),
    backupCodes: text().notNull(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    verified: boolean().notNull().default(true),
    failedVerificationCount: integer().notNull().default(0),
    lockedUntil: timestamp({ withTimezone: true }),
  },
  (t) => [index().on(t.userId), index().on(t.secret)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text().notNull(),
    providerId: text().notNull(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: id(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.identifier)],
);
