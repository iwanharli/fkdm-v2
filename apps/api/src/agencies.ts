// Agencies (instansi) and their weekly briefs. Superadmins manage the list; staff read the briefs
// of agencies working inside their own region. Nothing here sends anything to an agency.
import { schema } from "@fkdm/db";
import {
  type AgencyBrief,
  agencyAdvice,
  agencyFacts,
  type agencyInput,
  type z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { eq, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { type Actor, audit, rethrowConflict } from "./management.ts";
import { queueAgencyBriefs } from "./queue.ts";
import { rows } from "./sql.ts";

type Row = {
  id: string;
  name: string;
  regionCode: string | null;
  regionName: string | null;
  duties: string | null;
  isActive: boolean;
  categoryIds: string[] | null;
};

/** The agency's region lies inside the staff member's (a Jakarta-wide one only for province staff). */
const inside = (scope: string | null, region: string | null) =>
  !scope || (!!region && (region === scope || region.startsWith(`${scope}.`)));

export async function listAgencies(scope: string | null, superadmin: boolean) {
  const found = await rows<Row>(sql`
    select a.id, a.name, a.region_code as "regionCode", g.name as "regionName", a.duties,
      a.is_active as "isActive",
      array(select category_id::text from ${schema.agencyCategories} c where c.agency_id = a.id) as "categoryIds"
    from ${schema.agencies} a left join ${schema.regions} g on g.code = a.region_code
    order by a.name`);
  return found
    .filter((a) => superadmin || (a.isActive && inside(scope, a.regionCode)))
    .map((a) => ({
      ...a,
      regionName: a.regionName ?? "Seluruh Jakarta",
      categoryIds: a.categoryIds ?? [],
    }));
}

export async function saveAgency(input: z.output<typeof agencyInput>, actor: Actor) {
  if (input.regionCode) {
    const [region] = await db
      .select({ code: schema.regions.code })
      .from(schema.regions)
      .where(eq(schema.regions.code, input.regionCode));
    if (!region) throw new ORPCError("BAD_REQUEST", { message: "Wilayah tidak ditemukan" });
  }
  const values = {
    name: input.name,
    regionCode: input.regionCode,
    duties: input.duties || null,
    isActive: input.isActive,
  };
  try {
    const id = await db.transaction(async (tx) => {
      const [row] = input.id
        ? await tx
            .update(schema.agencies)
            .set(values)
            .where(eq(schema.agencies.id, input.id))
            .returning({ id: schema.agencies.id })
        : await tx.insert(schema.agencies).values(values).returning({ id: schema.agencies.id });
      if (!row) throw new ORPCError("NOT_FOUND", { message: "Instansi tidak ditemukan" });
      await tx.delete(schema.agencyCategories).where(eq(schema.agencyCategories.agencyId, row.id));
      await tx
        .insert(schema.agencyCategories)
        .values(
          [...new Set(input.categoryIds)].map((categoryId) => ({ agencyId: row.id, categoryId })),
        );
      return row.id;
    });
    await audit(actor, "agency.save", "agency", id, {
      name: input.name,
      categories: input.categoryIds.length,
      isActive: input.isActive,
    });
    // Last week's brief follows the new categories right away; Mondays cover the rest.
    if (input.isActive)
      await queueAgencyBriefs(id).catch((e) => console.error("agency brief queue", e));
    return { id };
  } catch (e) {
    if (e instanceof ORPCError) throw e;
    if ((e as { cause?: { code?: string } }).cause?.code === "23505")
      throw new ORPCError("CONFLICT", { message: "Nama instansi sudah dipakai." });
    rethrowConflict(e);
  }
}

export async function removeAgency(id: string, actor: Actor) {
  const deleted = await db
    .delete(schema.agencies)
    .where(eq(schema.agencies.id, id))
    .returning({ name: schema.agencies.name });
  if (!deleted.length) throw new ORPCError("NOT_FOUND", { message: "Instansi tidak ditemukan" });
  await audit(actor, "agency.remove", "agency", id, { name: deleted[0]?.name });
  return { ok: true as const };
}

export async function listAgencyBriefs(
  scope: string | null,
  superadmin: boolean,
  input: { agencyId: string; page: number; pageSize: number },
) {
  const visible = await listAgencies(scope, superadmin);
  if (!visible.some((a) => a.id === input.agencyId))
    throw new ORPCError("NOT_FOUND", { message: "Instansi tidak ditemukan" });
  const [items, [count]] = await Promise.all([
    rows<{
      weekStart: string;
      weekEnd: string;
      provider: string;
      generatedAt: string;
      facts: unknown;
      brief: unknown;
    }>(sql`
      select week_start::text as "weekStart", week_end::text as "weekEnd", provider,
        generated_at as "generatedAt", facts, brief
      from ${schema.agencyBriefs} where agency_id = ${input.agencyId}
      order by week_start desc limit ${input.pageSize} offset ${(input.page - 1) * input.pageSize}`),
    rows<{ total: number }>(
      sql`select count(*)::int as total from ${schema.agencyBriefs} where agency_id = ${input.agencyId}`,
    ),
  ]);
  return {
    items: items.map(
      (b): AgencyBrief => ({
        ...b,
        generatedAt: new Date(b.generatedAt),
        // Older formats are shown without the part that no longer fits.
        facts: agencyFacts.safeParse(b.facts).data ?? null,
        brief: b.brief ? (agencyAdvice.safeParse(b.brief).data ?? null) : null,
      }),
    ),
    total: count?.total ?? 0,
    page: input.page,
    pageSize: input.pageSize,
  };
}
