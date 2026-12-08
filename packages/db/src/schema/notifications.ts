import { sql } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { deliveryStatus, devicePlatform, notificationChannel } from "./enums.ts";
import { regions } from "./regions.ts";
import { createdAt, id } from "./types.ts";
import { users } from "./users.ts";

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().notNull(),
    title: text().notNull(),
    body: text(),
    url: text(),
    data: jsonb(),
    readAt: timestamp({ withTimezone: true }),
    // Sent as a browser push (or skipped): the worker picks up rows where this is null.
    pushedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_push_pending_idx").on(t.createdAt).where(sql`${t.pushedAt} IS NULL`),
    index("notifications_unread_idx")
      .on(t.userId, t.createdAt.desc())
      .where(sql`${t.readAt} IS NULL`),
    index().on(t.userId, t.createdAt.desc()),
  ],
);

/** One row per send attempt. Stores no message content (it may hold reset links). */
export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: id(),
    notificationId: uuid()
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    channel: notificationChannel().notNull(),
    status: deliveryStatus().notNull().default("pending"),
    providerMessageId: text(),
    error: text(),
    sentAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.notificationId)],
);

export const pushTokens = pgTable(
  "push_tokens",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expoToken: text().notNull().unique(),
    platform: devicePlatform().notNull(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId)],
);

/**
 * A warning officers send to the pelapor of a region ("waspada rencana tawuran malam ini"):
 * shown on their home page until it ends, and sent once as a notification.
 */
export const areaAlerts = pgTable(
  "area_alerts",
  {
    id: id(),
    // Null: all of Jakarta.
    regionCode: text().references(() => regions.code),
    title: text().notNull(),
    body: text().notNull(),
    createdBy: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    endsAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index().on(t.endsAt)],
);

/** A browser that agreed to receive push notifications (Web Push; mobile apps use push_tokens). */
export const webPushSubscriptions = pgTable(
  "web_push_subscriptions",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text().notNull().unique(),
    p256dh: text().notNull(),
    auth: text().notNull(),
    userAgent: text(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId)],
);
