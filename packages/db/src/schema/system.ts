import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { aiSummaryStatus } from "./enums.ts";
import { regions } from "./regions.ts";
import { createdAt, id, updatedAt } from "./types.ts";
import { users } from "./users.ts";

/** Who did what. Replaces v1 t_users_activity_history; prune by created_at. */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorId: uuid().references(() => users.id, { onDelete: "set null" }),
    action: text().notNull(),
    entityType: text(),
    entityId: text(),
    ip: text(),
    userAgent: text(),
    meta: jsonb(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.createdAt), index().on(t.entityType, t.entityId), index().on(t.actorId)],
);

export const aiSummaries = pgTable(
  "ai_summaries",
  {
    id: id(),
    // NULL = all regions.
    regionCode: text().references(() => regions.code),
    weekStart: date().notNull(),
    weekEnd: date().notNull(),
    status: aiSummaryStatus().notNull(),
    provider: text().notNull(),
    summary: text(),
    facts: jsonb(),
    /** Full AI analysis (sections, level, recommendations); null for template summaries. */
    analysis: jsonb(),
    generatedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique().on(t.regionCode, t.weekStart).nullsNotDistinct()],
);

/** Every call to the AI provider: tokens, estimated cost, how long, whether it worked. */
export const aiUsage = pgTable(
  "ai_usage",
  {
    id: id(),
    /** "weekly" (analysis), "agency" (agency brief) or "test" (settings page). */
    purpose: text().notNull(),
    model: text().notNull(),
    regionCode: text(),
    weekStart: date(),
    promptTokens: integer().notNull().default(0),
    cacheHitTokens: integer().notNull().default(0),
    cacheMissTokens: integer().notNull().default(0),
    completionTokens: integer().notNull().default(0),
    reasoningTokens: integer().notNull().default(0),
    /** At the prices set when the call was made (USD). */
    costUsd: doublePrecision().notNull().default(0),
    durationMs: integer().notNull().default(0),
    ok: boolean().notNull(),
    error: text(),
    actorId: uuid().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.createdAt)],
);

/** The provider account balance over time (USD), read before and after runs and on demand. */
export const aiBalance = pgTable(
  "ai_balance",
  {
    id: id(),
    currency: text().notNull(),
    total: doublePrecision().notNull(),
    granted: doublePrecision().notNull(),
    toppedUp: doublePrecision().notNull(),
    /** What prompted the reading: "run", "test", "page". */
    reason: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.createdAt)],
);

/** Static pages such as help and FAQ (v1 t_web_contents). */
export const pages = pgTable(
  "pages",
  {
    id: id(),
    slug: text().notNull(),
    locale: text().notNull().default("id"),
    title: text().notNull(),
    body: text().notNull(),
    isPublished: boolean().notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique().on(t.slug, t.locale)],
);

/** Key/value settings such as alert email recipients (v1 t_web_settings). */
export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: updatedAt(),
});

/** Release notes shown in the app (v1 t_web_version). */
export const appReleases = pgTable("app_releases", {
  id: id(),
  version: text().notNull().unique(),
  title: text(),
  headline: text(),
  releasedOn: date().notNull(),
  items: jsonb().notNull(),
  isStable: boolean().notNull().default(true),
  createdAt: createdAt(),
});
