// Sharing a report into a region chat room, and the report cards people see there.
//
// Rules (decided Dec 2026):
// - pelapor share only their own reports, waiting or accepted (not rejected);
// - pemantau (viewer) do not share: their role only reads;
// - admins share reports of their region, superadmins any;
// - sensitive reports are never shared;
// - only into a room whose region contains the report's region (its village, district, city or
//   the province), so a report never reaches another area's room.
// The card shows code, category, title, status and village; never the reporter, the text,
// photos or the location. Cards are not trusted from the message: each viewer asks the API
// (reportCards), which answers with the report as it is now and as far as they may know it.
import { randomBytes } from "node:crypto";
import { schema } from "@fkdm/db";
import { isStaff } from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { sql } from "drizzle-orm";
import { db } from "../db.ts";
import { audit } from "../management.ts";
import { findInScope, staffScope, type Viewer, viewerAccess } from "../reports.ts";
import { rows } from "../sql.ts";
import { listRegionRooms, userToken } from "./chat.ts";
import { mxid } from "./rooms.ts";
import { roomCovers, shareRefusal } from "./share-rules.ts";
import { enc, getMatrix, synapse } from "./synapse.ts";

const WEB_URL = (process.env.WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const REPORT_FIELD = "id.fkdm.report";

const STATUS: Record<string, string> = {
  submitted: "Menunggu",
  accepted: "Diterima",
  rejected: "Ditolak",
};

type Row = {
  id: string;
  code: string;
  title: string;
  status: string;
  sensitive: boolean;
  reporterId: string;
  regionCode: string;
  regionName: string;
  categoryName: string | null;
};

async function load(codes: string[]): Promise<Row[]> {
  if (!codes.length) return [];
  return rows<Row>(sql`
    select r.id, r.code, r.title, r.status, r.sensitive, r.reporter_id as "reporterId",
      r.region_code as "regionCode", g.name as "regionName", c.name as "categoryName"
    from ${schema.reports} r
    join ${schema.regions} g on g.code = r.region_code
    left join ${schema.categories} c on c.id = r.category_id
    where r.deleted_at is null and r.code in ${codes}
  `);
}

type Sharer = Viewer & { code: string; name: string };

/** Shares a report into a region room as the user, after checking every rule above. */
export async function shareReport(user: Sharer, input: { code: string; roomId: string }) {
  const m = await getMatrix();
  if (!m) throw new ORPCError("PRECONDITION_FAILED", { message: "Chat belum diatur." });
  const [report] = await load([input.code]);
  if (!report) throw new ORPCError("NOT_FOUND", { message: "Laporan tidak ditemukan." });
  const refusal = shareRefusal(user, report);
  if (refusal) throw new ORPCError("FORBIDDEN", { message: refusal });
  // Admins: only reports they could open (their region). Out of scope looks like missing.
  if (isStaff(user.role) && user.role !== "superadmin")
    await findInScope(report.code, { scopeCode: staffScope(user) });

  const room = [...(await listRegionRooms(m))].find(([, r]) => r.id === input.roomId);
  if (!room) throw new ORPCError("BAD_REQUEST", { message: "Ruang itu bukan ruang wilayah." });
  const [roomCode] = room;
  if (!roomCovers(roomCode, report.regionCode))
    throw new ORPCError("FORBIDDEN", {
      message: "Laporan ini berada di luar wilayah ruang tersebut.",
    });

  // Sent as the user (a token valid for a minute), so it shows as theirs in every client.
  const asUser = { ...m, adminToken: await userToken(m, mxid(user.code, m.serverName), 60_000) };
  const label = [report.categoryName, STATUS[report.status]].filter(Boolean).join(" · ");
  const { event_id } = await synapse<{ event_id: string }>(
    asUser,
    "PUT",
    `/_matrix/client/v3/rooms/${enc(input.roomId)}/send/m.room.message/fkdm-share-${randomBytes(8).toString("hex")}`,
    {
      msgtype: "m.text",
      // Other chat apps show this text; FKDM shows a live card instead.
      body: `Laporan ${report.code}${label ? ` (${label})` : ""}: ${report.title}\n${WEB_URL}/laporan/view/${report.code}`,
      [REPORT_FIELD]: { code: report.code },
    },
  );
  await audit({ id: user.id }, "chat.share_report", "report", report.code, {
    room: roomCode,
    roomName: room[1].name,
  });
  return { eventId: event_id };
}

export type ReportCard =
  | { code: string; state: "unknown" }
  | {
      code: string;
      state: "ok";
      title: string;
      status: string;
      category: string | null;
      region: string;
      canOpen: boolean;
    };

/**
 * Cards for the reports shared in the rooms the viewer reads: the report as it is now. Unknown,
 * deleted, and sensitive ones (unless the viewer may open them) come back as "unknown".
 */
export async function reportCards(viewer: Viewer, codes: string[]): Promise<ReportCard[]> {
  const found = new Map((await load(codes)).map((r) => [r.code, r]));
  const access = viewerAccess(viewer);
  return Promise.all(
    codes.map(async (code): Promise<ReportCard> => {
      const r = found.get(code);
      if (!r) return { code, state: "unknown" };
      const canOpen = await findInScope(code, access).then(
        () => true,
        () => false,
      );
      if (r.sensitive && !canOpen) return { code, state: "unknown" };
      return {
        code,
        state: "ok",
        title: r.title,
        status: r.status,
        category: r.categoryName,
        region: r.regionName,
        canOpen,
      };
    }),
  );
}

/** The region rooms a report may be shared into that this user is in (for the share dialog). */
export async function shareTargets(user: Sharer, code: string) {
  const m = await getMatrix();
  if (!m) return { refusal: "Chat belum diatur.", rooms: [] };
  const [report] = await load([code]);
  if (!report) return { refusal: "Laporan tidak ditemukan.", rooms: [] };
  const refusal = shareRefusal(user, report);
  if (refusal) return { refusal, rooms: [] };
  if (isStaff(user.role) && user.role !== "superadmin") {
    const ok = await findInScope(report.code, { scopeCode: staffScope(user) }).then(
      () => true,
      () => false,
    );
    if (!ok) return { refusal: "Laporan tidak ditemukan.", rooms: [] };
  }
  const { joined_rooms: joined } = await synapse<{ joined_rooms: string[] }>(
    m,
    "GET",
    `/_synapse/admin/v1/users/${enc(mxid(user.code, m.serverName))}/joined_rooms`,
  ).catch(() => ({ joined_rooms: [] as string[] }));
  const mine = new Set(joined);
  const rooms = [...(await listRegionRooms(m))]
    .filter(([roomCode, r]) => mine.has(r.id) && roomCovers(roomCode, report.regionCode))
    .map(([roomCode, r]) => ({ id: r.id, name: r.name, code: roomCode }))
    // Closest room first: the village, then district, city, province.
    .sort((a, b) => b.code.length - a.code.length);
  return { refusal: null, rooms };
}
