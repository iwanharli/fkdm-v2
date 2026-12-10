// Kelola Chat (superadmin): the region rooms on the homeserver and who is in them, matched to
// FKDM accounts. Read-only; the connection itself is set in Pengaturan sistem › Chat Matrix.
import { schema } from "@fkdm/db";
import { ORPCError } from "@orpc/server";
import { inArray, sql } from "drizzle-orm";
import { db } from "../db.ts";
import { aliasRegion, codeFromMxid } from "./rooms.ts";
import { enc, getMatrix, type Matrix, synapse } from "./synapse.ts";

async function need(): Promise<Matrix> {
  const m = await getMatrix();
  if (!m) throw new ORPCError("PRECONDITION_FAILED", { message: "Chat belum diatur." });
  return m;
}

type AdminRoom = {
  room_id: string;
  name: string | null;
  canonical_alias: string | null;
  joined_members: number;
  joined_local_members: number;
};

/** Every region room (by its alias) with its member count, and the number of chat accounts. */
export async function chatRooms() {
  const m = await need();
  const rooms: AdminRoom[] = [];
  let from: number | undefined = 0;
  while (from !== undefined) {
    const page: { rooms: AdminRoom[]; next_batch?: number } = await synapse(
      m,
      "GET",
      `/_synapse/admin/v1/rooms?limit=500&from=${from}`,
    );
    rooms.push(...page.rooms);
    from = page.next_batch;
  }
  const accounts = await synapse<{ total: number }>(
    m,
    "GET",
    "/_synapse/admin/v2/users?limit=1&guests=false&deactivated=false",
  )
    .then((r) => r.total)
    .catch(() => null);

  const region = rooms
    .map((r) => {
      const code = r.canonical_alias?.endsWith(`:${m.serverName}`)
        ? aliasRegion(r.canonical_alias)
        : null;
      return code ? { id: r.room_id, name: r.name ?? code, code, members: r.joined_members } : null;
    })
    .filter((r) => r !== null)
    .sort((a, b) => a.code.localeCompare(b.code));
  return {
    rooms: region,
    otherRooms: rooms.length - region.length,
    accounts,
    serverName: m.serverName,
    clientUrl: m.clientUrl,
  };
}

/** The people in one room, with their FKDM name, role and region where the account is ours. */
export async function chatRoomMembers(roomId: string) {
  const m = await need();
  const { state } = await synapse<{
    state: {
      type: string;
      state_key?: string;
      content: { membership?: string; displayname?: string };
    }[];
  }>(m, "GET", `/_synapse/admin/v1/rooms/${enc(roomId)}/state`);
  const { users: power = {} } =
    (state.find((e) => e.type === "m.room.power_levels")?.content as {
      users?: Record<string, number>;
    }) ?? {};
  const joined = state.filter(
    (e) => e.type === "m.room.member" && e.state_key && e.content.membership === "join",
  );
  const codes = joined
    .map((e) => codeFromMxid(e.state_key ?? "", m.serverName))
    .filter((c): c is string => !!c);
  const fkdm = codes.length
    ? await db
        .select({
          code: sql<string>`lower(${schema.users.code})`,
          name: schema.users.name,
          role: schema.users.role,
          regionName: schema.regions.name,
        })
        .from(schema.users)
        .leftJoin(schema.regions, sql`${schema.regions.code} = ${schema.users.regionCode}`)
        .where(inArray(sql`lower(${schema.users.code})`, codes))
    : [];
  const byCode = new Map(fkdm.map((u) => [u.code, u]));
  return joined
    .map((e) => {
      const id = e.state_key ?? "";
      const u = byCode.get(codeFromMxid(id, m.serverName) ?? "");
      return {
        id,
        name: u?.name ?? e.content.displayname ?? id,
        role: u?.role ?? null,
        region: u?.regionName ?? null,
        admin: (power[id] ?? 0) >= 100,
      };
    })
    .sort((a, b) => Number(b.admin) - Number(a.admin) || a.name.localeCompare(b.name));
}
