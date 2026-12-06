// Pure v1 -> v2 value mapping. No database access, so it can be unit tested.
import type { ReportStatus, UserRole } from "@fkdm/shared";
import { userRoles } from "@fkdm/shared";

const statusMap: Record<string, ReportStatus> = {
  dilaporkan: "submitted",
  diterima: "accepted",
  ditolak: "rejected",
};

export function mapStatus(v1: string | null): ReportStatus | null {
  return v1 ? (statusMap[v1.trim().toLowerCase()] ?? null) : null;
}

export function mapRole(v1: string | null): UserRole | null {
  return userRoles.find((r) => r === v1?.trim().toLowerCase()) ?? null;
}

export function mapGender(v1: string | null): "male" | "female" | null {
  const g = v1?.trim().toLowerCase();
  return g === "male" || g === "female" ? g : null;
}

/** v1 stores "lat,lng" text. Returns a WGS84 point, or null when missing or out of range. */
export function parseGps(v1: string | null): { x: number; y: number } | null {
  const m = v1?.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { x: lng, y: lat };
}

/** Empty strings and placeholders like "-" become null. */
export function blankToNull(v: string | null | undefined): string | null {
  const t = v?.trim();
  return t && t !== "-" ? t : null;
}

/** NIK is stored as given, digits only; invalid lengths are reported but kept. */
export function normalizeNik(v1: string | null): { nik: string | null; valid: boolean } {
  const digits = blankToNull(v1)?.replace(/\D/g, "") || null;
  return { nik: digits, valid: digits === null || digits.length === 16 };
}

type HistoryRow = {
  status: string | null;
  title: string;
  message: string | null;
  actorId: string | null;
  createdAt: Date;
};
type EventRow = {
  type: "created" | "comment" | "status_changed";
  actorId: string | null;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus | null;
  body: string | null;
  createdAt: Date;
};

/**
 * v1 history only records review actions. v2 timeline starts with a "created" event,
 * then each v1 row becomes a status change when the status differs, otherwise a comment.
 */
export function buildEvents(
  report: { reporterId: string; createdAt: Date },
  history: HistoryRow[],
): EventRow[] {
  const events: EventRow[] = [
    {
      type: "created",
      actorId: report.reporterId,
      fromStatus: null,
      toStatus: "submitted",
      body: null,
      createdAt: report.createdAt,
    },
  ];
  let current: ReportStatus = "submitted";
  for (const h of [...history].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const status = mapStatus(h.status);
    const body = blankToNull(h.message) ?? blankToNull(h.title);
    if (status && status !== current) {
      events.push({
        type: "status_changed",
        actorId: h.actorId,
        fromStatus: current,
        toStatus: status,
        body,
        createdAt: h.createdAt,
      });
      current = status;
    } else {
      events.push({
        type: "comment",
        actorId: h.actorId,
        fromStatus: null,
        toStatus: null,
        body,
        createdAt: h.createdAt,
      });
    }
  }
  return events;
}
