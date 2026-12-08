// The chat rooms a user is in, with unread counts. Counts come straight from the homeserver's
// database (read-only, MATRIX_DB_URL) because Synapse has no admin API for them; without it,
// or before the user's first visit, their region rooms are listed without counts.
import postgres from "postgres";
import type { ChatUser } from "./chat.ts";
import { listRegionRooms } from "./chat.ts";
import { mxid, roomScope } from "./rooms.ts";
import { matrix } from "./synapse.ts";

const synapseDb = process.env.MATRIX_DB_URL
  ? postgres(process.env.MATRIX_DB_URL, { max: 3, idle_timeout: 60 })
  : null;

export type ChatRoom = { id: string; name: string; unread: number };

export async function chatStatus(user: ChatUser) {
  const m = matrix;
  if (!m) return { enabled: false, counts: false, unread: 0, rooms: [] as ChatRoom[] };

  if (synapseDb) {
    // Synapse folds notifications and read receipts into event_push_summary only every ~30 s,
    // so add what came after: notifying events newer than both the summary and the last read
    // receipt it saw, or, when a newer receipt has not been folded in yet, everything after it.
    const rooms = await synapseDb<ChatRoom[]>`
      select m.room_id as id,
        coalesce(s.name, (select a.room_alias from room_aliases a where a.room_id = m.room_id limit 1), 'Percakapan') as name,
        (case when rc.r > coalesce(ps.last_receipt, 0)
          then (select count(*) from event_push_actions a where a.user_id = m.user_id
                and a.room_id = m.room_id and a.notif = 1 and a.stream_ordering > rc.r)
          else coalesce(ps.notif, 0) + (select count(*) from event_push_actions a where a.user_id = m.user_id
                and a.room_id = m.room_id and a.notif = 1
                and a.stream_ordering > greatest(coalesce(ps.upto, 0), coalesce(ps.last_receipt, 0)))
        end)::int as unread
      from local_current_membership m
      left join room_stats_state s on s.room_id = m.room_id
      left join lateral (select sum(p.notif_count) as notif, max(p.stream_ordering) as upto,
          max(p.last_receipt_stream_ordering) as last_receipt
        from event_push_summary p where p.user_id = m.user_id and p.room_id = m.room_id) ps on true
      left join lateral (select coalesce(max(r.event_stream_ordering), 0) as r from receipts_linearized r
        where r.user_id = m.user_id and r.room_id = m.room_id
          and r.receipt_type in ('m.read', 'm.read.private')) rc on true
      where m.user_id = ${mxid(user.code, m.serverName)} and m.membership = 'join'
      order by unread desc, name`;
    // Not in the chat yet (never opened it): show the rooms they will join instead.
    if (rooms.length)
      return {
        enabled: true,
        counts: true,
        unread: rooms.reduce((n, r) => n + r.unread, 0),
        rooms,
      };
  }

  const scope = roomScope(user.regionCode);
  const rooms = [...(await listRegionRooms(m))]
    .filter(([code]) => scope.includes(code))
    .sort(([a], [b]) => a.length - b.length || a.localeCompare(b))
    .map(([, r]) => ({ ...r, unread: 0 }));
  return { enabled: true, counts: false, unread: 0, rooms };
}
