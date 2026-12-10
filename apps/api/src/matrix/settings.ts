// Pengaturan › Chat (superadmin): the Matrix connection, a full check, and the two jobs that
// used to be terminal scripts (create the region rooms, hand over to a new admin account).
import { decryptSecret, encryptSecret, schema } from "@fkdm/db";
import {
  CHAT_SETTING,
  type ChatSettingsView,
  type chatHandoverInput,
  type chatSettingsInput,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { asc, sql } from "drizzle-orm";
import { db } from "../db.ts";
import { type Actor, audit } from "../management.ts";
import { createRegionRoom, listRegionRooms } from "./chat.ts";
import { synapseDbFor } from "./status.ts";
import {
  enc,
  forgetMatrix,
  getMatrix,
  loadChatSettings,
  type Matrix,
  matrixFrom,
  type StoredChat,
  synapse,
} from "./synapse.ts";

type Job = NonNullable<ChatSettingsView["job"]>;
// One job at a time, in this API process (enough for a superadmin page).
let job: Job | null = null;

const view = (s: StoredChat): ChatSettingsView => ({
  enabled: s.enabled,
  serverUrl: s.serverUrl,
  serverName: s.serverName,
  clientUrl: s.clientUrl,
  hasAdminToken: !!s.adminTokenEnc,
  hasHashKey: !!s.hashKeyEnc,
  hasDbUrl: !!s.dbUrlEnc,
  source: matrixFrom(s).source,
  job,
});

export const getChatSettings = async () => view(await loadChatSettings());

async function store(value: StoredChat) {
  await db
    .insert(schema.settings)
    .values({ key: CHAT_SETTING, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  forgetMatrix();
}

export async function saveChat(input: z.output<typeof chatSettingsInput>, actor: Actor) {
  const prev = await loadChatSettings();
  const next: StoredChat = {
    ...prev,
    enabled: input.enabled,
    serverUrl: input.serverUrl,
    serverName: input.serverName,
    clientUrl: input.clientUrl,
  };
  const secret = (v: string | undefined, old: string | null) =>
    v === undefined ? old : v ? encryptSecret(v) : null;
  next.adminTokenEnc = secret(input.adminToken, prev.adminTokenEnc);
  next.hashKeyEnc = secret(input.hashKey, prev.hashKeyEnc);
  next.dbUrlEnc = secret(input.dbUrl, prev.dbUrlEnc);
  if (next.enabled && matrixFrom(next).source !== "settings")
    throw new ORPCError("BAD_REQUEST", {
      message:
        "Lengkapi alamat homeserver, nama server, alamat klien, dan token admin sebelum mengaktifkan.",
    });
  await store(next);
  await audit(actor, "settings.chat", "setting", CHAT_SETTING, {
    enabled: next.enabled,
    serverUrl: next.serverUrl,
    serverName: next.serverName,
    clientUrl: next.clientUrl,
    adminTokenChanged: input.adminToken !== undefined,
    hashKeyChanged: input.hashKey !== undefined,
    dbUrlChanged: input.dbUrl !== undefined,
  });
  return view(next);
}

export async function revealChatHashKey(actor: Actor) {
  const s = await loadChatSettings();
  await audit(actor, "settings.chat_reveal", "setting", CHAT_SETTING, {});
  return { hashKey: s.hashKeyEnc ? decryptSecret(s.hashKeyEnc) : null };
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Checks every part the chat needs and says what is wrong in plain words. */
export async function testChat() {
  const m = await getMatrix();
  const empty = { admin: null, version: null, rooms: null, db: null, client: null };
  if (!m) return { ok: false, message: "Chat belum diatur.", ...empty };
  const problems: string[] = [];

  let admin: { userId: string; isAdmin: boolean } | null = null;
  let version: string | null = null;
  try {
    const who = await synapse<{ user_id: string }>(m, "GET", "/_matrix/client/v3/account/whoami");
    const user = await synapse<{ admin: boolean }>(
      m,
      "GET",
      `/_synapse/admin/v2/users/${enc(who.user_id)}`,
    ).catch(() => ({ admin: false }));
    admin = { userId: who.user_id, isAdmin: user.admin };
    if (!user.admin) problems.push(`${who.user_id} bukan admin server.`);
    version = (
      await synapse<{ server_version: string }>(
        m,
        "GET",
        "/_synapse/admin/v1/server_version",
      ).catch(() => ({ server_version: null as unknown as string }))
    ).server_version;
  } catch (e) {
    return {
      ok: false,
      message: `Homeserver atau token admin tidak dapat dipakai: ${message(e)}`,
      ...empty,
    };
  }

  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.regions);
  const regions = count?.n ?? 0;
  const existing = (await listRegionRooms(m).catch(() => new Map())).size;
  if (existing < regions) problems.push(`${regions - existing} ruang wilayah belum dibuat.`);

  let dbOk: boolean | null = null;
  const pool = synapseDbFor(m.dbUrl);
  if (pool) {
    dbOk = await pool`select 1`.then(
      () => true,
      () => false,
    );
    if (!dbOk)
      problems.push(
        "Database homeserver tidak dapat dibaca; jumlah pesan belum dibaca tidak tampil.",
      );
  }

  const client = await fetch(`${m.clientUrl}/config.json`, { signal: AbortSignal.timeout(8000) })
    .then((r) => r.ok)
    .catch(() => false);
  if (!client) problems.push("Klien chat tidak menjawab di alamat klien.");
  if (!m.hashKey) problems.push("Kunci login (hash) kosong; klien chat menolak tautan dari FKDM.");

  return {
    ok: problems.length === 0,
    message: problems.length ? problems.join(" ") : "Semua bagian chat terhubung.",
    admin,
    version,
    rooms: { regions, existing },
    db: dbOk,
    client,
  };
}

function startJob(
  kind: Job["kind"],
  total: number,
  run: (tick: (msg?: string) => void) => Promise<string>,
) {
  if (job?.running) throw new ORPCError("CONFLICT", { message: "Masih ada proses yang berjalan." });
  job = { kind, running: true, done: 0, total, message: "Berjalan…", at: new Date().toISOString() };
  const current = job;
  run((msg) => {
    current.done++;
    if (msg) current.message = msg;
  })
    .then((msg) => {
      current.message = msg;
    })
    .catch((e) => {
      current.message = `Gagal: ${message(e)}`;
    })
    .finally(() => {
      current.running = false;
      current.at = new Date().toISOString();
    });
}

const needMatrix = async (): Promise<Matrix> => {
  const m = await getMatrix();
  if (!m) throw new ORPCError("BAD_REQUEST", { message: "Chat belum diatur." });
  return m;
};

/** v1's `app:matrix generate-room`: a room for every region that has none yet. */
export async function createChatRooms(actor: Actor) {
  const m = await needMatrix();
  const { user_id: admin } = await synapse<{ user_id: string }>(
    m,
    "GET",
    "/_matrix/client/v3/account/whoami",
  );
  // The admin account creates hundreds of rooms and later adds members: lift its rate limits.
  await synapse(m, "POST", `/_synapse/admin/v1/users/${enc(admin)}/override_ratelimit`, {
    messages_per_second: 0,
    burst_count: 0,
  });
  const existing = await listRegionRooms(m);
  const regions = (
    await db
      .select({ code: schema.regions.code, name: schema.regions.name })
      .from(schema.regions)
      .orderBy(asc(schema.regions.code))
  ).filter((r) => !existing.has(r.code));
  await audit(actor, "settings.chat_rooms", "setting", CHAT_SETTING, { missing: regions.length });
  startJob("rooms", regions.length, async (tick) => {
    for (const r of regions) {
      await createRegionRoom(m, r.code, r.name);
      tick(`Membuat ruang ${r.name}`);
    }
    return regions.length
      ? `${regions.length} ruang wilayah dibuat.`
      : "Semua ruang wilayah sudah ada.";
  });
  return getChatSettings();
}

/** Every room id on the homeserver. */
async function allRooms(m: Matrix) {
  const ids: { id: string; name: string | null }[] = [];
  let from: number | undefined = 0;
  while (from !== undefined) {
    const page: { rooms: { room_id: string; name: string | null }[]; next_batch?: number } =
      await synapse(m, "GET", `/_synapse/admin/v1/rooms?limit=500&from=${from}`);
    for (const r of page.rooms) ids.push({ id: r.room_id, name: r.name });
    from = page.next_batch;
  }
  return ids;
}

/**
 * Makes `target` a server admin with full power in every room, using the current (old) admin
 * token. Then the new account's token can replace the old one without losing control of the
 * region rooms, which the old admin created.
 */
export async function handoverRooms(
  m: Matrix,
  target: string,
  tick: (msg?: string) => void = () => {},
) {
  const { user_id: current } = await synapse<{ user_id: string }>(
    m,
    "GET",
    "/_matrix/client/v3/account/whoami",
  );
  if (current === target) throw new Error("Akun itu adalah admin yang sedang dipakai.");
  const user = await synapse<{ admin: boolean; deactivated: boolean }>(
    m,
    "GET",
    `/_synapse/admin/v2/users/${enc(target)}`,
  ).catch(() => null);
  if (!user) throw new Error(`${target} belum ada di homeserver; buat akunnya dulu.`);
  if (user.deactivated) throw new Error(`${target} sudah dinonaktifkan.`);
  if (!user.admin)
    await synapse(m, "PUT", `/_synapse/admin/v2/users/${enc(target)}`, { admin: true });
  // Both sides send one event per room: without this Synapse answers 429 after a few dozen
  // (seen on the 318-room handover of 2026-12-10).
  for (const who of [current, target])
    await synapse(m, "POST", `/_synapse/admin/v1/users/${enc(who)}/override_ratelimit`, {
      messages_per_second: 0,
      burst_count: 0,
    });
  let done = 0;
  let failed = 0;
  for (const room of await allRooms(m)) {
    try {
      // Join first: on a private room make_room_admin alone only invites, and every invite then
      // waits for the new admin to accept it by hand.
      await synapse(m, "POST", `/_synapse/admin/v1/join/${enc(room.id)}`, {
        user_id: target,
      }).catch(() => {});
      await synapse(m, "POST", `/_synapse/admin/v1/rooms/${enc(room.id)}/make_room_admin`, {
        user_id: target,
      });
      done++;
    } catch {
      failed++;
    }
    tick();
  }
  return { current, done, failed };
}

export async function chatHandover(input: z.output<typeof chatHandoverInput>, actor: Actor) {
  const m = await needMatrix();
  const total = (await allRooms(m)).length;
  await audit(actor, "settings.chat_handover", "setting", CHAT_SETTING, { target: input.userId });
  startJob("handover", total, async (tick) => {
    const r = await handoverRooms(m, input.userId, tick);
    return `${input.userId} kini admin di ${r.done} ruang${r.failed ? ` (${r.failed} gagal)` : ""}. Simpan token admin baru di atas, uji, lalu nonaktifkan ${r.current}.`;
  });
  return getChatSettings();
}
