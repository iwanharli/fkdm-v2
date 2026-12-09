// Browser push: new in-app notifications go out to the browsers their users subscribed. One
// place for every kind (report, comment, decision, area warning), so no sender forgets it.
import { inQuietHours, readPrefs } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import * as webpush from "web-push";
import { db } from "../db.ts";

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
export const pushReady = !!(publicKey && privateKey);
if (publicKey && privateKey)
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@fkdm.invalid",
    publicKey,
    privateKey,
  );

type Pending = {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  subscription: string;
  prefs: unknown;
  endpoint: string;
  p256dh: string;
  auth: string;
};

/** Sends notifications of the last 30 minutes not yet pushed; returns how many were sent. */
export async function sendPendingPush(): Promise<number> {
  if (!pushReady) return 0;
  const pending = (await db.execute(sql`
    select n.id, n.title, n.body, n.url, s.id as subscription, s.endpoint, s.p256dh, s.auth, u.prefs
    from notifications n join web_push_subscriptions s on s.user_id = n.user_id
    join users u on u.id = n.user_id
    where n.pushed_at is null and n.created_at > now() - interval '30 minutes'
    order by n.created_at limit 500`)) as unknown as Pending[];
  if (!pending.length) return 0;

  let sent = 0;
  const gone = new Set<string>();
  const now = new Date();
  for (const p of pending) {
    // Quiet hours: no push (the notification still waits in the app).
    if (inQuietHours(readPrefs(p.prefs), now)) continue;
    try {
      await webpush.sendNotification(
        { endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } },
        JSON.stringify({ title: p.title, body: p.body ?? "", url: p.url ?? "/" }),
        { TTL: 60 * 60 },
      );
      sent++;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      // The browser unsubscribed or the subscription expired: stop sending to it.
      if (status === 404 || status === 410) gone.add(p.subscription);
      else console.error("push failed", status, (error as Error).message);
    }
  }
  // Marked once tried: a transient failure is not retried (the in-app notification remains).
  const ids = [...new Set(pending.map((p) => p.id))];
  await db.execute(sql`update notifications set pushed_at = now() where id in ${ids}`);
  if (gone.size) await db.execute(sql`delete from web_push_subscriptions where id in ${[...gone]}`);
  return sent;
}
