import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { gender, userRole, userStatus } from "./enums.ts";
import { regions } from "./regions.ts";
import { bytea, citext, createdAt, id, updatedAt } from "./types.ts";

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
export const memberProfiles = pgTable("member_profiles", {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: "restrict" }),
  // AES-256-GCM ciphertext; nik_hash (HMAC-SHA256) allows lookup without decrypting.
  nikEncrypted: bytea(),
  nikHash: bytea().unique(),
  birthplace: text(),
  birthdate: date(),
  gender: gender(),
  updatedAt: updatedAt(),
});

// ---- Better Auth tables ----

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
