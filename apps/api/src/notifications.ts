import { schema } from "@fkdm/db";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "./db.ts";

export async function listNotifications(userId: string, page: number, pageSize: number) {
  const mine = eq(schema.notifications.userId, userId);
  const [items, [totals], [unread]] = await Promise.all([
    db
      .select({
        id: schema.notifications.id,
        type: schema.notifications.type,
        title: schema.notifications.title,
        body: schema.notifications.body,
        url: schema.notifications.url,
        readAt: schema.notifications.readAt,
        createdAt: schema.notifications.createdAt,
      })
      .from(schema.notifications)
      .where(mine)
      .orderBy(desc(schema.notifications.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: count() }).from(schema.notifications).where(mine),
    db
      .select({ n: count() })
      .from(schema.notifications)
      .where(and(mine, isNull(schema.notifications.readAt))),
  ]);
  return { items, total: totals?.n ?? 0, unread: unread?.n ?? 0 };
}

export async function unreadCount(userId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
  return { count: row?.n ?? 0 };
}

export async function markRead(userId: string, ids?: string[]) {
  const updated = await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(schema.notifications.userId, userId),
        isNull(schema.notifications.readAt),
        ids?.length ? inArray(schema.notifications.id, ids) : undefined,
      ),
    )
    .returning({ id: schema.notifications.id });
  return { updated: updated.length };
}

/** The public VAPID key browsers subscribe with; null when push is not configured. */
export const pushKey = () => ({ publicKey: process.env.VAPID_PUBLIC_KEY || null });

/** Saves (or moves to this user) a browser's push subscription. */
export async function subscribePush(
  userId: string,
  input: { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string },
) {
  await db
    .insert(schema.webPushSubscriptions)
    .values({
      userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userAgent: input.userAgent ?? null,
    })
    // Same browser, another account (shared phone): the subscription follows the new sign-in.
    .onConflictDoUpdate({
      target: schema.webPushSubscriptions.endpoint,
      set: { userId, p256dh: input.keys.p256dh, auth: input.keys.auth },
    });
  return { ok: true as const };
}

export async function unsubscribePush(userId: string, endpoint: string) {
  await db
    .delete(schema.webPushSubscriptions)
    .where(
      and(
        eq(schema.webPushSubscriptions.userId, userId),
        eq(schema.webPushSubscriptions.endpoint, endpoint),
      ),
    );
  return { ok: true as const };
}
