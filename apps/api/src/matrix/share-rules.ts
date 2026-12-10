// The pure rules for sharing a report into chat (see share.ts), kept apart so they are tested.
import { isStaff } from "@fkdm/shared";

/** Room region contains the report region: "31.74" contains "31.74.06.1001". */
export const roomCovers = (roomCode: string, reportRegion: string) =>
  reportRegion === roomCode || reportRegion.startsWith(`${roomCode}.`);

/** Why this person may not share this report, or null when they may (scope checked apart). */
export function shareRefusal(
  user: { id: string; role: string },
  r: { sensitive: boolean; status: string; reporterId: string },
) {
  if (user.role === "viewer") return "Pemantau tidak dapat membagikan laporan ke chat.";
  if (r.sensitive) return "Laporan sensitif tidak dapat dibagikan.";
  if (!isStaff(user.role)) {
    if (r.reporterId !== user.id) return "Pelapor hanya dapat membagikan laporannya sendiri.";
    if (r.status === "rejected") return "Laporan yang ditolak tidak dapat dibagikan.";
  }
  return null;
}
