import { index, integer, pgTable, real, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { categories } from "./categories.ts";
import { reports } from "./reports.ts";
import { createdAt, id, updatedAt } from "./types.ts";

/**
 * An issue: reports about the same matter, grouped by the worker (same field, similar words,
 * nearby places). Grouping is incremental, so an issue keeps its id and name as it grows.
 */
export const issues = pgTable(
  "issues",
  {
    id: id(),
    /** The field (bidang) all its reports share. */
    fieldId: uuid().references(() => categories.id, { onDelete: "set null" }),
    title: text().notNull(),
    /** gangguan (a problem or risk), kegiatan (an activity or event), rutin (routine "all calm" patrols). */
    kind: text().notNull().default("kegiatan"),
    summary: text(),
    /** Who is involved, in general words (warga, pelajar, ormas). */
    actors: text().array().notNull().default([]),
    aspects: text().array().notNull().default([]),
    keywords: text().array().notNull().default([]),
    /** "template" or "deepseek:<model>". */
    provider: text().notNull().default("template"),
    /** Reports in the issue when it was last named; it is named again once it grows enough. */
    namedSize: integer().notNull().default(0),
    namedAt: timestamp({ withTimezone: true }),
    firstAt: timestamp({ withTimezone: true }).notNull(),
    lastAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.lastAt)],
);

/** Which issue a report belongs to (at most one). */
export const issueReports = pgTable(
  "issue_reports",
  {
    reportId: uuid()
      .primaryKey()
      .references(() => reports.id, { onDelete: "cascade" }),
    issueId: uuid()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    /** How close the report was to the issue when it joined (0-1). */
    score: real(),
  },
  (t) => [index().on(t.issueId)],
);
