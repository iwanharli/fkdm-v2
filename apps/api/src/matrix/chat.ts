// FKDM accounts in the Matrix chat: each user gets an account named after their member code
// and is kept in the rooms of their region (see rooms.ts). Accounts have no Matrix password:
// people log in through FKDM (silent login) or the homeserver's password check against FKDM.
import { randomBytes } from "node:crypto";
import { schema } from "@fkdm/db";
import { eq, sql } from "drizzle-orm";
import { db } from "../db.ts";
import { registerPusher } from "./push.ts";
import { aliasRegion, mxid, roomFor, roomScope, silentLoginHash } from "./rooms.ts";
import { enc, getMatrix, type Matrix, MatrixError, synapse } from "./synapse.ts";

export type ChatUser = {
  id: string;
  code: string;
  name: string;
  regionCode: string | null;
};

const DEVICE_ID = "FKDM-WEB";
/** Chat sessions last this long; then people reopen the chat from FKDM (or log in again). */
const CHAT_TOKEN_DAYS = 30;

/**
 * A token to act as the user. The homeserver keeps these as the admin's tokens, so they
 * outlive a deactivation (which does remove the user from every room): always give a lifetime.
 */
export async function userToken(m: Matrix, id: string, lifetimeMs: number) {
  const { access_token } = await synapse<{ access_token: string }>(
    m,
    "POST",
    `/_synapse/admin/v1/users/${enc(id)}/login`,
    { valid_until_ms: Date.now() + lifetimeMs },
  );
  return access_token;
}

type Room = { id: string; name: string };

// Region rooms by region code. Rooms change rarely (created by `matrix:rooms` or below).
let roomCache: { at: number; rooms: Map<string, Room> } | null = null;
const ROOM_CACHE_MS = 5 * 60_000;

export async function listRegionRooms(m: Matrix): Promise<Map<string, Room>> {
  if (roomCache && Date.now() - roomCache.at < ROOM_CACHE_MS) return roomCache.rooms;
  const rooms = new Map<string, Room>();
  let from: number | undefined = 0;
  while (from !== undefined) {
    const page: {
      rooms: { room_id: string; name: string | null; canonical_alias: string | null }[];
      next_batch?: number;
    } = await synapse(m, "GET", `/_synapse/admin/v1/rooms?limit=500&from=${from}`);
    for (const r of page.rooms) {
      const code = r.canonical_alias?.endsWith(`:${m.serverName}`)
        ? aliasRegion(r.canonical_alias)
        : null;
      if (code) rooms.set(code, { id: r.room_id, name: r.name ?? code });
    }
    from = page.next_batch;
  }
  roomCache = { at: Date.now(), rooms };
  return rooms;
}

/** Creates the room of one region, as the admin account (which can then add members). */
export async function createRegionRoom(m: Matrix, code: string, regionName: string): Promise<Room> {
  const room = roomFor(code, regionName);
  try {
    const { room_id } = await synapse<{ room_id: string }>(
      m,
      "POST",
      "/_matrix/client/v3/createRoom",
      {
        room_alias_name: room.alias,
        name: room.name,
        topic: room.topic,
        preset: "private_chat",
        visibility: "private",
        creation_content: { "m.federate": false },
      },
    );
    roomCache = null;
    return { id: room_id, name: room.name };
  } catch (error) {
    // Created meanwhile (another request, or an alias v1 already used): look it up instead.
    if (error instanceof MatrixError && error.errcode === "M_ROOM_IN_USE") {
      const { room_id } = await synapse<{ room_id: string }>(
        m,
        "GET",
        `/_matrix/client/v3/directory/room/${enc(`#${room.alias}:${m.serverName}`)}`,
      );
      roomCache = null;
      return { id: room_id, name: room.name };
    }
    throw error;
  }
}

type MatrixAccount = { deactivated: boolean } | null;

export async function account(m: Matrix, id: string): Promise<MatrixAccount> {
  try {
    return await synapse<{ deactivated: boolean }>(m, "GET", `/_synapse/admin/v2/users/${enc(id)}`);
  } catch (error) {
    if (error instanceof MatrixError && error.status === 404) return null;
    throw error;
  }
}

/** Creates or re-activates the user's Matrix account and keeps its display name current. */
async function ensureAccount(m: Matrix, user: ChatUser) {
  const id = mxid(user.code, m.serverName);
  const existing = await account(m, id);
  await synapse(m, "PUT", `/_synapse/admin/v2/users/${enc(id)}`, {
    displayname: user.name,
    // Re-activating needs a password; nobody knows this one, logins go through FKDM.
    ...(existing?.deactivated
      ? { deactivated: false, password: randomBytes(24).toString("base64url") }
      : {}),
  });
  return id;
}

/** Joins the user to the rooms of their region and removes them from other region rooms. */
async function syncRooms(m: Matrix, id: string, regionCode: string | null) {
  const scope = roomScope(regionCode);
  const rooms = await listRegionRooms(m);

  // The user's own region (and its parent) always gets a room.
  const missing = scope.codes.filter((code) => !rooms.has(code));
  if (missing.length) {
    const names = await db
      .select({ code: schema.regions.code, name: schema.regions.name })
      .from(schema.regions)
      .where(sql`${schema.regions.code} in ${missing}`);
    for (const r of names) rooms.set(r.code, await createRegionRoom(m, r.code, r.name));
  }

  const { joined_rooms: joined } = await synapse<{ joined_rooms: string[] }>(
    m,
    "GET",
    `/_synapse/admin/v1/users/${enc(id)}/joined_rooms`,
  );
  const joinedSet = new Set(joined);
  const added: string[] = [];
  for (const [code, room] of rooms) {
    const belongs = scope.includes(code);
    if (belongs && !joinedSet.has(room.id)) {
      await synapse(m, "POST", `/_synapse/admin/v1/join/${enc(room.id)}`, { user_id: id });
      added.push(room.id);
    } else if (!belongs && joinedSet.has(room.id)) {
      // Moved to another region: no longer reads this region's chat.
      await synapse(m, "POST", `/_matrix/client/v3/rooms/${enc(room.id)}/kick`, {
        user_id: id,
        reason: "Wilayah tugas berubah",
      });
    }
  }
  if (added.length) await markRead(m, id, added);
}

/**
 * Joining for the user goes through an invite, which counts as an unread notification.
 * Read receipts on the newest event (their own join) start the rooms with nothing unread.
 */
async function markRead(m: Matrix, id: string, roomIds: string[]) {
  const asUser = { ...m, adminToken: await userToken(m, id, 60_000) };
  for (const room of roomIds) {
    const { chunk } = await synapse<{ chunk: { event_id: string }[] }>(
      asUser,
      "GET",
      `/_matrix/client/v3/rooms/${enc(room)}/messages?dir=b&limit=1`,
    );
    const latest = chunk[0]?.event_id;
    if (latest)
      await synapse(
        asUser,
        "POST",
        `/_matrix/client/v3/rooms/${enc(room)}/receipt/m.read/${enc(latest)}`,
        {},
      );
  }
}

/**
 * Link that logs the user into the chat client (and opens a room, if given). The token is
 * issued by the homeserver for this user; the hash lets the client trust the link.
 */
export async function chatLoginUrl(user: ChatUser, room?: string) {
  const m = await getMatrix();
  if (!m) throw new Error("Matrix chat is not configured");
  const id = await ensureAccount(m, user);
  await syncRooms(m, id, user.regionCode);
  const access_token = await userToken(m, id, CHAT_TOKEN_DAYS * 86_400_000);
  const timestamp = Math.floor(Date.now() / 1000);
  const params = new URLSearchParams({
    baseUrl: m.serverUrl,
    accessToken: access_token,
    userId: id,
    deviceId: DEVICE_ID,
    timestamp: String(timestamp),
    hash: silentLoginHash(id, DEVICE_ID, timestamp, m.hashKey),
  });
  if (room) params.set("redirect", `${m.clientUrl}/home/${enc(room)}`);
  return `${m.clientUrl}/silent-login?${params}`;
}

/** How long a session for the chat panel inside FKDM lasts; the browser asks again after. */
const PANEL_TOKEN_DAYS = 7;

/**
 * A session for the chat panel inside FKDM: the browser talks to the homeserver itself with
 * this token (as the chat client does). Account and rooms are brought up to date first.
 */
export async function chatSession(user: ChatUser) {
  const m = await getMatrix();
  if (!m) return null;
  const id = await ensureAccount(m, user);
  await syncRooms(m, id, user.regionCode);
  const lifetime = PANEL_TOKEN_DAYS * 86_400_000;
  const accessToken = await userToken(m, id, lifetime);
  // Mentions and replies then reach FKDM's bell and browser push (push.ts).
  await registerPusher(m, accessToken, user.id).catch((error) =>
    console.error("chat pusher failed", user.code, error),
  );
  return {
    baseUrl: m.serverUrl,
    userId: id,
    accessToken,
    expiresAt: new Date(Date.now() + lifetime).toISOString(),
  };
}

/**
 * After an admin changes an account: suspended or deleted users lose chat access at once
 * (deactivating removes them from every room and blocks password logins); active users get
 * their rooms and name updated. Users who never opened the chat are left alone.
 */
export async function chatAccountChanged(userId: string) {
  const m = await getMatrix();
  if (!m) return;
  const [user] = await db
    .select({
      id: schema.users.id,
      code: schema.users.code,
      name: schema.users.name,
      regionCode: schema.users.regionCode,
      status: schema.users.status,
      deletedAt: schema.users.deletedAt,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  if (!user) return;
  const id = mxid(user.code, m.serverName);
  const existing = await account(m, id);
  if (!existing) return;
  if (user.status !== "active" || user.deletedAt) {
    if (!existing.deactivated)
      await synapse(m, "POST", `/_synapse/admin/v1/deactivate/${enc(id)}`, { erase: false });
    return;
  }
  if (existing.deactivated) return; // Re-activated on their next visit to the chat.
  await synapse(m, "PUT", `/_synapse/admin/v2/users/${enc(id)}`, { displayname: user.name });
  await syncRooms(m, id, user.regionCode);
}

/** Runs an account update in the background; chat trouble never fails the admin's action. */
export function afterAccountChange(userId: string) {
  chatAccountChanged(userId).catch((error) => console.error("matrix sync failed", userId, error));
}
