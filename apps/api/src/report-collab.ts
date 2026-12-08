// Following a report up together: comments on its timeline and volunteers tagged to it
// (v1 "Tag Petugas Wilayah Terkait"). Rights come from reportFor().
import { schema } from "@fkdm/db";
import type { AssignCandidate } from "@fkdm/shared";
import { isStaff } from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { reportFor, type Viewer } from "./reports.ts";
import { rows } from "./sql.ts";

/** Where a notification about a report takes each person: the staff panel or the volunteer page. */
async function linkFor(userIds: string[], code: string) {
  if (!userIds.length) return new Map<string, string>();
  const users = await db
    .select({ id: schema.users.id, role: schema.users.role })
    .from(schema.users)
    .where(inArray(schema.users.id, userIds));
  return new Map(
    users.map((u) => [u.id, isStaff(u.role) ? `/admin/reports/${code}` : `/reports/${code}`]),
  );
}

const excerpt = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function addComment(code: string, body: string, viewer: Viewer) {
  const report = await reportFor(code, viewer);
  if (!report.canComment)
    throw new ORPCError("FORBIDDEN", { message: "Anda tidak dapat berkomentar" });

  // Everyone following the report hears about it: reporter, tagged volunteers, the reviewer.
  const assignees = await db
    .select({ id: schema.reportAssignees.userId })
    .from(schema.reportAssignees)
    .where(eq(schema.reportAssignees.reportId, report.id));
  const recipients = [
    ...new Set([report.reporterId, report.reviewedBy, ...assignees.map((a) => a.id)]),
  ].filter((id): id is string => !!id && id !== viewer.id);
  const links = await linkFor(recipients, report.code);

  await db.transaction(async (tx) => {
    await tx.insert(schema.reportEvents).values({
      reportId: report.id,
      actorId: viewer.id,
      type: "comment",
      body,
    });
    if (recipients.length)
      await tx.insert(schema.notifications).values(
        recipients.map((userId) => ({
          userId,
          type: "report_comment",
          title: `Komentar baru di laporan ${report.code}`,
          body: excerpt(body),
          url: links.get(userId) ?? `/reports/${report.code}`,
          data: { code: report.code },
        })),
      );
  });
  return { ok: true as const };
}

/**
 * Who can be tagged: active volunteers in the report's district (own village first), not the
 * reporter, not already tagged. v1 offered only the report's village; the district gives
 * coordinators someone to pick where a village has no volunteer yet.
 */
export async function assignCandidates(code: string, q: string, viewer: Viewer) {
  const report = await reportFor(code, viewer);
  if (!report.canAssign)
    throw new ORPCError("FORBIDDEN", { message: "Anda tidak dapat menandai pelapor" });
  return candidates(report, q, undefined, viewer.id);
}

async function candidates(
  report: { id: string; regionCode: string; reporterId: string },
  q: string,
  only?: string[],
  exclude?: string,
) {
  const district = report.regionCode.slice(0, 8);
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  return rows<AssignCandidate>(sql`
    select u.id, u.name, u.code, g.name as "regionName", (u.region_code = ${report.regionCode}) as "sameVillage"
    from ${schema.users} u left join ${schema.regions} g on g.code = u.region_code
    where u.role = 'member' and u.status = 'active' and u.deleted_at is null
      and u.region_code like ${`${district}%`} and u.id <> ${report.reporterId}
      and not exists (select 1 from ${schema.reportAssignees} a where a.report_id = ${report.id} and a.user_id = u.id)
      ${q ? sql`and (u.name ilike ${like} or u.code ilike ${like})` : sql``}
      ${only ? sql`and u.id in ${only}` : sql``}
      ${exclude ? sql`and u.id <> ${exclude}` : sql``}
    order by (u.region_code = ${report.regionCode}) desc, u.name
    limit 100
  `);
}

export async function assignVolunteers(code: string, userIds: string[], viewer: Viewer) {
  const report = await reportFor(code, viewer);
  if (!report.canAssign)
    throw new ORPCError("FORBIDDEN", { message: "Anda tidak dapat menandai pelapor" });
  // Only people the picker offered: never someone outside the district, inactive, or the reporter.
  const picked = await candidates(report, "", [...new Set(userIds)], viewer.id);
  if (!picked.length)
    throw new ORPCError("BAD_REQUEST", { message: "Pelapor tidak dapat ditandai" });

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.reportAssignees)
      .values(picked.map((u) => ({ reportId: report.id, userId: u.id, assignedBy: viewer.id })))
      .onConflictDoNothing();
    await tx.insert(schema.reportEvents).values(
      picked.map((u) => ({
        reportId: report.id,
        actorId: viewer.id,
        type: "assigned" as const,
        body: `${u.name} (${u.code})`,
      })),
    );
    await tx.insert(schema.notifications).values(
      picked.map((u) => ({
        userId: u.id,
        type: "report_assigned",
        title: `Anda ditandai pada laporan ${report.code}`,
        body: `${report.title}. Bantu tindak lanjuti laporan ini di wilayah Anda.`,
        url: `/reports/${report.code}`,
        data: { code: report.code },
      })),
    );
  });
  return { added: picked.length };
}

export async function unassignVolunteer(code: string, userId: string, viewer: Viewer) {
  const report = await reportFor(code, viewer);
  if (!report.canAssign)
    throw new ORPCError("FORBIDDEN", { message: "Anda tidak dapat mengubah penandaan" });
  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(schema.reportAssignees)
      .where(
        and(
          eq(schema.reportAssignees.reportId, report.id),
          eq(schema.reportAssignees.userId, userId),
        ),
      )
      .returning({ userId: schema.reportAssignees.userId });
    if (!removed.length)
      throw new ORPCError("NOT_FOUND", { message: "Pelapor tidak ditandai pada laporan ini" });
    const [u] = await tx
      .select({ name: schema.users.name, code: schema.users.code })
      .from(schema.users)
      .where(eq(schema.users.id, userId));
    await tx.insert(schema.reportEvents).values({
      reportId: report.id,
      actorId: viewer.id,
      type: "unassigned",
      body: u ? `${u.name} (${u.code})` : null,
    });
  });
  return { ok: true as const };
}
