// Chat notifications through the Matrix push gateway API. Each FKDM chat session registers an
// HTTP pusher with the homeserver; the homeserver then POSTs to /_matrix/push/v1/notify here for
// every event the user's push rules notify about, with their unread count. We keep that count
// (the chat badge, without reading the homeserver's database) and, when someone mentions or
// answers the user, add an FKDM notification (bell, and browser push through the worker).
import { createHmac, timingSafeEqual } from "node:crypto";
import { schema } from "@fkdm/db";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db.ts";
import { codeFromMxid } from "./rooms.ts";
import { getMatrix, type Matrix, synapse } from "./synapse.ts";

const APP_ID = "id.fkdm.web";
const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");
/**
 * The homeserver insists on this exact path for HTTP pushers. MATRIX_PUSH_URL overrides the
 * whole address where the homeserver cannot reach API_URL as is (locally: 127.0.0.1, since
 * Synapse does not resolve "localhost").
 */
export const PUSH_PATH = "/_matrix/push/v1/notify";

const sign = (userId: string) =>
  createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
    .update(`chat-push:${userId}`)
    .digest("hex")
    .slice(0, 32);

/** The pusher's key: the FKDM user id with a signature, so only our pushers are believed. */
export const pushKeyFor = (userId: string) => `${userId}.${sign(userId)}`;

/** The FKDM user a push key belongs to, or null for a key we did not make. */
export function userOfPushKey(key: string) {
  const dot = key.lastIndexOf(".");
  if (dot < 1) return null;
  const userId = key.slice(0, dot);
  const given = Buffer.from(key.slice(dot + 1));
  const expected = Buffer.from(sign(userId));
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}

/** Registers (or refreshes) the user's pusher, acting with their chat session token. */
export async function registerPusher(m: Matrix, accessToken: string, userId: string) {
  await synapse({ ...m, adminToken: accessToken }, "POST", "/_matrix/client/v3/pushers/set", {
    kind: "http",
    app_id: APP_ID,
    pushkey: pushKeyFor(userId),
    app_display_name: "FKDM Jakarta",
    device_display_name: "FKDM web",
    lang: "id",
    data: { url: process.env.MATRIX_PUSH_URL || `${API_URL}${PUSH_PATH}` },
    append: false,
  });
}

// Unread chat messages per FKDM user, as last told by the homeserver. In memory: after a
// restart it fills again with the next message or read receipt.
const unread = new Map<string, number>();
export const chatUnreadOf = (userId: string) => unread.get(userId);

type Notification = {
  event_id?: string;
  room_id?: string;
  type?: string;
  sender?: string;
  sender_display_name?: string;
  room_name?: string;
  content?: { body?: string; msgtype?: string; "m.relates_to"?: { rel_type?: string } };
  counts?: { unread?: number };
  devices?: { app_id: string; pushkey: string; tweaks?: { highlight?: boolean } }[];
};

/** "> <@x> quoted\n\nanswer" → "answer"; then shortened for a notification line. */
function excerpt(body: string) {
  const lines = body.split("\n");
  let i = 0;
  while (i < lines.length && lines[i]?.startsWith("> ")) i++;
  const text = lines.slice(i).join(" ").replace(/\s+/g, " ").trim();
  return text.length > 140 ? `${text.slice(0, 139)}…` : text;
}

const KIND: Record<string, string> = {
  "m.image": "mengirim foto",
  "m.audio": "mengirim pesan suara",
  "m.file": "mengirim berkas",
};

export const pushGateway = new Hono().post(PUSH_PATH, async (c) => {
  const body = (await c.req.json().catch(() => null)) as { notification?: Notification } | null;
  const n = body?.notification;
  if (!n?.devices?.length) return c.json({ rejected: [] });
  const m = await getMatrix();
  const rejected: string[] = [];

  for (const device of n.devices) {
    const userId = device.app_id === APP_ID ? userOfPushKey(device.pushkey) : null;
    if (!userId) {
      rejected.push(device.pushkey);
      continue;
    }
    if (typeof n.counts?.unread === "number") unread.set(userId, n.counts.unread);

    // Bell and push only when this person is mentioned or answered (the highlight tweak), for
    // a new message (not an edit) from someone else.
    if (
      !m ||
      !n.event_id ||
      !n.room_id ||
      n.type !== "m.room.message" ||
      !device.tweaks?.highlight ||
      n.content?.["m.relates_to"]?.rel_type === "m.replace"
    )
      continue;
    const [user] = await db
      .select({ code: schema.users.code, status: schema.users.status })
      .from(schema.users)
      .where(eq(schema.users.id, userId));
    if (user?.status !== "active") continue;
    if (n.sender && codeFromMxid(n.sender, m.serverName) === user.code.toLowerCase()) continue;

    const [seen] = await db
      .select({ id: schema.notifications.id })
      .from(schema.notifications)
      .where(
        and(
          eq(schema.notifications.userId, userId),
          eq(schema.notifications.type, "chat_mention"),
          sql`${schema.notifications.data}->>'eventId' = ${n.event_id}`,
        ),
      );
    if (seen) continue;
    const who = n.sender_display_name ?? n.sender ?? "Seseorang";
    const room = (n.room_name ?? "ruang chat").replace(/ - [\d.]+$/, "");
    const text = KIND[n.content?.msgtype ?? ""] ?? excerpt(n.content?.body ?? "");
    await db.insert(schema.notifications).values({
      userId,
      type: "chat_mention",
      title: `${who} menyebut Anda di ${room}`,
      body: text,
      url: `/buka-chat/${encodeURIComponent(n.room_id)}`,
      data: { eventId: n.event_id, roomId: n.room_id },
    });
  }
  return c.json({ rejected });
});
