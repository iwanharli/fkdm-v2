// The audit log as superadmins read it: who did what, to what, newest first.
import { schema } from "@fkdm/db";
import { auditGroups, type auditListInput, type z } from "@fkdm/shared";
import { type SQL, sql } from "drizzle-orm";
import { rows } from "./sql.ts";

type Entry = {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  actorName: string | null;
  actorCode: string | null;
  meta: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
  total: number;
};

export async function listAudit(input: z.output<typeof auditListInput>) {
  const where: SQL[] = [sql`true`];
  if (input.group) {
    const prefixes = auditGroups[input.group].map((p) => sql`l.action like ${`${p}%`}`);
    where.push(sql`(${sql.join(prefixes, sql` or `)})`);
  }
  const q = input.q?.trim();
  if (q)
    where.push(
      sql`(u.name ilike ${`%${q}%`} or u.code ilike ${`${q}%`} or l.entity_id ilike ${`${q}%`})`,
    );
  const found = await rows<Entry>(sql`
    select l.id, l.action, l.entity_type as "entityType", l.entity_id as "entityId",
      u.name as "actorName", u.code as "actorCode", l.meta, l.ip, l.created_at as "createdAt",
      count(*) over ()::int as total
    from ${schema.auditLogs} l left join ${schema.users} u on u.id = l.actor_id
    where ${sql.join(where, sql` and `)}
    order by l.created_at desc, l.id desc
    limit ${input.pageSize} offset ${(input.page - 1) * input.pageSize}`);
  return {
    items: found.map(({ total: _, ...e }) => ({ ...e, createdAt: new Date(e.createdAt) })),
    total: found[0]?.total ?? 0,
  };
}
