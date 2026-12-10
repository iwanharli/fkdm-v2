import {
  boolean,
  date,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { categories } from "./categories.ts";
import { regions } from "./regions.ts";
import { createdAt, id, updatedAt } from "./types.ts";

/**
 * Government agencies (instansi) that act on reports, e.g. Dinas SDA or Satpol PP. Briefs are
 * read in the panel and printed by hand; nothing is ever sent to an agency from here.
 */
export const agencies = pgTable("agencies", {
  id: id(),
  name: text().notNull().unique(),
  // Where the agency works; NULL = all of Jakarta.
  regionCode: text().references(() => regions.code),
  /** What the agency handles, in a sentence (given to the AI as context). */
  duties: text(),
  isActive: boolean().notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** The categories an agency handles; a category counts with everything below it. */
export const agencyCategories = pgTable(
  "agency_categories",
  {
    agencyId: uuid()
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    categoryId: uuid()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.agencyId, t.categoryId] }), index().on(t.categoryId)],
);

/** One agency's weekly brief: the numbers it was written from and, when AI wrote it, the advice. */
export const agencyBriefs = pgTable(
  "agency_briefs",
  {
    id: id(),
    agencyId: uuid()
      .notNull()
      .references(() => agencies.id, { onDelete: "cascade" }),
    weekStart: date().notNull(),
    weekEnd: date().notNull(),
    /** "template" when written without AI. */
    provider: text().notNull(),
    facts: jsonb().notNull(),
    brief: jsonb(),
    generatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.agencyId, t.weekStart)],
);
