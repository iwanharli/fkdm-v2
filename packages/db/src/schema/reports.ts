import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { generateReportCode } from "../report-code.ts";
import { categories } from "./categories.ts";
import { locationQuality, reportEventType, reportStatus, reportUrgency } from "./enums.ts";
import { regions } from "./regions.ts";
import { createdAt, id, point, tsvector, updatedAt } from "./types.ts";
import { users } from "./users.ts";

export const reports = pgTable(
  "reports",
  {
    id: id(),
    code: text().notNull().unique().$defaultFn(generateReportCode),
    // v1 issue_code, kept so old links can redirect.
    legacyCode: text().unique(),
    reporterId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    categoryId: uuid().references(() => categories.id, { onDelete: "restrict" }),
    customCategory: text(),
    title: text().notNull(),
    description: text().notNull(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    locationText: text().notNull(),
    location: point(),
    // v1 reports only: how trustworthy the point is (see locationQualities); null = checked.
    locationQuality: locationQuality(),
    // Volunteer's device GPS when reporting; the incident must be within MAX_INCIDENT_DISTANCE_M of it.
    reporterLocation: point(),
    reporterLocationAccuracy: real(),
    reporterLocatedAt: timestamp({ withTimezone: true }),
    regionCode: text()
      .notNull()
      .references(() => regions.code),
    suggestedAction: text(),
    stakeholder: text(),
    status: reportStatus().notNull().default("submitted"),
    urgency: reportUrgency().notNull().default("normal"),
    // Reporter asked to stay unknown: only superadmins and province admins see who sent it.
    sensitive: boolean().notNull().default(false),
    // Chosen by the form once per draft: a resend after a lost response returns the same report.
    submissionKey: uuid(),
    reviewedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp({ withTimezone: true }),
    // Urgent report still waiting past its deadline was raised to province officers (once).
    escalatedAt: timestamp({ withTimezone: true }),
    search: tsvector().generatedAlwaysAs(
      sql`to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(description, ''))`,
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index("reports_active_region_occurred_idx")
      .on(t.regionCode, t.occurredAt.desc())
      .where(sql`${t.deletedAt} IS NULL`),
    index().on(t.status, t.occurredAt.desc()),
    index().on(t.categoryId),
    index().on(t.reporterId),
    index().using("gist", t.location),
    index().using("gin", t.search),
    uniqueIndex().on(t.reporterId, t.submissionKey),
  ],
);

export const reportAttachments = pgTable(
  "report_attachments",
  {
    id: id(),
    reportId: uuid()
      .notNull()
      .references(() => reports.id, { onDelete: "restrict" }),
    uploadedBy: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    storageKey: text().notNull().unique(),
    originalName: text().notNull(),
    mimeType: text().notNull(),
    sizeBytes: bigint({ mode: "number" }).notNull(),
    width: integer(),
    height: integer(),
    // Hash of the file as uploaded: proof that the stored original is unchanged.
    sha256: text(),
    // From the photo's EXIF: { takenAt (ISO), camera, lat, lng }; null when the file has none.
    exif: jsonb().$type<{
      takenAt: string | null;
      camera: string | null;
      lat: number | null;
      lng: number | null;
    }>(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.reportId)],
);

/** Append-only report timeline: creation, comments, status changes, assignments. */
export const reportEvents = pgTable(
  "report_events",
  {
    id: id(),
    reportId: uuid()
      .notNull()
      .references(() => reports.id, { onDelete: "restrict" }),
    actorId: uuid().references(() => users.id, { onDelete: "set null" }),
    type: reportEventType().notNull(),
    fromStatus: reportStatus(),
    toStatus: reportStatus(),
    body: text(),
    attachmentId: uuid().references(() => reportAttachments.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.reportId, t.createdAt)],
);

export const reportAssignees = pgTable(
  "report_assignees",
  {
    reportId: uuid()
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    note: text(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.reportId, t.userId] }), index().on(t.userId)],
);
