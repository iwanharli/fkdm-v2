// Superadmin management of users and categories. Every change is written to audit_logs.
import { schema } from "@fkdm/db";
import type {
  CategoryRow,
  createCategoryInput,
  createUserInput,
  resetPasswordInput,
  UserRow,
  updateCategoryInput,
  updateUserInput,
  usersListInput,
  z,
} from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { and, eq, type SQL, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { afterAccountChange } from "./matrix/chat.ts";
import { passwordHasher } from "./password.ts";
import { rows } from "./sql.ts";

export type Actor = { id: string };

export async function audit(
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string,
  meta?: object,
) {
  await db
    .insert(schema.auditLogs)
    .values({ actorId: actor.id, action, entityType, entityId, meta: meta ?? null });
}

/** Turns unique-constraint violations into a readable conflict. */
export function rethrowConflict(error: unknown): never {
  const e = error as {
    code?: string;
    constraint_name?: string;
    cause?: { code?: string; constraint_name?: string };
  };
  const pg = e.cause ?? e;
  if (pg.code === "23505") {
    const c = pg.constraint_name ?? "";
    const message = c.includes("email")
      ? "Email sudah dipakai akun lain (termasuk akun yang dihapus)."
      : c.includes("phone")
        ? "Nomor HP sudah dipakai akun lain."
        : c.includes("code")
          ? "Kode sudah dipakai."
          : "Data sudah ada.";
    throw new ORPCError("CONFLICT", { message });
  }
  throw error;
}

export const blank = (v: string | undefined) => (v?.trim() ? v.trim() : null);

// ---------------- Users ----------------

const USER_SORT: Record<z.output<typeof usersListInput>["sort"], SQL> = {
  name: sql`lower(u.name)`,
  code: sql`u.code`,
  reports: sql`reports`,
  lastActiveAt: sql`u.last_active_at`,
  createdAt: sql`u.created_at`,
};

export async function listUsers(input: z.output<typeof usersListInput>) {
  const q = input.q?.trim();
  const filters: SQL[] = [sql`u.deleted_at is null`];
  if (q) {
    const like = `%${q}%`;
    filters.push(
      sql`(u.name ilike ${like} or u.email ilike ${like} or u.code ilike ${like} or u.phone ilike ${like})`,
    );
  }
  if (input.status) filters.push(sql`u.status = ${input.status}`);
  if (input.regionCode) filters.push(sql`g.path <@ ${input.regionCode}::ltree`);
  const where = sql.join(filters, sql` and `);
  const withRole = input.role ? sql`${where} and u.role = ${input.role}` : where;
  const from = sql`from ${schema.users} u left join ${schema.regions} g on g.code = u.region_code`;
  const direction = input.desc ? sql`desc` : sql`asc`;

  const [items, counts] = await Promise.all([
    rows<UserRow & { total: number }>(sql`
      select u.id, u.code, u.name, u.email, u.phone, u.role, u.status,
        u.region_code as "regionCode", g.name as "regionName",
        (select count(*) from ${schema.reports} r where r.reporter_id = u.id and r.deleted_at is null)::int as reports,
        u.last_active_at as "lastActiveAt", u.created_at as "createdAt",
        u.two_factor_enabled as "twoFactorEnabled",
        count(*) over ()::int as total
      ${from}
      where ${withRole}
      order by ${USER_SORT[input.sort]} ${direction} nulls last, u.id
      limit ${input.pageSize} offset ${(input.page - 1) * input.pageSize}
    `),
    rows<{ role: UserRow["role"]; n: number }>(
      sql`select u.role, count(*)::int as n ${from} where ${where} group by u.role`,
    ),
  ]);

  const roleCounts = { member: 0, admin: 0, superadmin: 0, viewer: 0 };
  for (const c of counts) roleCounts[c.role] = c.n;
  let total = items[0]?.total;
  if (total === undefined) {
    const [row] = await rows<{ n: number }>(
      sql`select count(*)::int as n ${from} where ${withRole}`,
    );
    total = row?.n ?? 0;
  }
  return {
    items: items.map(({ total: _, ...u }) => ({
      ...u,
      lastActiveAt: u.lastActiveAt ? new Date(u.lastActiveAt) : null,
      createdAt: new Date(u.createdAt),
    })),
    total,
    page: input.page,
    pageSize: input.pageSize,
    roleCounts,
  };
}

async function regionExists(code: string | null) {
  if (!code) return;
  const [r] = await db
    .select({ code: schema.regions.code })
    .from(schema.regions)
    .where(eq(schema.regions.code, code));
  if (!r) throw new ORPCError("BAD_REQUEST", { message: "Wilayah tidak ditemukan" });
}

async function signOutEverywhere(userId: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export async function createUser(input: z.output<typeof createUserInput>, actor: Actor) {
  const regionCode = blank(input.regionCode);
  await regionExists(regionCode);
  const hash = await passwordHasher.hash(input.password);
  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(schema.users)
        .values({
          name: input.name,
          email: input.email.toLowerCase(),
          phone: blank(input.phone),
          role: input.role,
          regionCode,
          emailVerified: true,
        })
        .returning({ id: schema.users.id, code: schema.users.code });
      if (!user) throw new Error("User was not saved");
      await tx
        .insert(schema.accounts)
        .values({ userId: user.id, accountId: user.id, providerId: "credential", password: hash });
      await tx.insert(schema.auditLogs).values({
        actorId: actor.id,
        action: "user.create",
        entityType: "user",
        entityId: user.id,
        meta: { role: input.role, regionCode },
      });
      return user;
    });
  } catch (e) {
    rethrowConflict(e);
  }
}

/** Superadmins cannot lock themselves out. */
function guardSelf(actor: Actor, id: string, message: string) {
  if (actor.id === id) throw new ORPCError("BAD_REQUEST", { message });
}

export async function updateUser(input: z.output<typeof updateUserInput>, actor: Actor) {
  const regionCode = blank(input.regionCode);
  await regionExists(regionCode);
  const [before] = await db
    .select({ role: schema.users.role, status: schema.users.status })
    .from(schema.users)
    .where(and(eq(schema.users.id, input.id), sql`${schema.users.deletedAt} is null`));
  if (!before) throw new ORPCError("NOT_FOUND", { message: "Pengguna tidak ditemukan" });
  if (input.role !== before.role)
    guardSelf(actor, input.id, "Anda tidak dapat mengubah peran akun sendiri.");
  if (input.status !== "active")
    guardSelf(actor, input.id, "Anda tidak dapat menonaktifkan akun sendiri.");

  try {
    await db
      .update(schema.users)
      .set({
        name: input.name,
        email: input.email.toLowerCase(),
        phone: blank(input.phone),
        role: input.role,
        regionCode,
        status: input.status,
      })
      .where(eq(schema.users.id, input.id));
  } catch (e) {
    rethrowConflict(e);
  }
  if (input.status !== "active") await signOutEverywhere(input.id);
  afterAccountChange(input.id);
  await audit(actor, "user.update", "user", input.id, {
    role: before.role === input.role ? undefined : { from: before.role, to: input.role },
    status: before.status === input.status ? undefined : { from: before.status, to: input.status },
    regionCode,
  });
  return { ok: true as const };
}

export async function resetPassword(input: z.output<typeof resetPasswordInput>, actor: Actor) {
  const hash = await passwordHasher.hash(input.password);
  const updated = await db
    .update(schema.accounts)
    .set({ password: hash })
    .where(and(eq(schema.accounts.userId, input.id), eq(schema.accounts.providerId, "credential")))
    .returning({ id: schema.accounts.id });
  if (!updated.length) {
    const [user] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.id, input.id));
    if (!user) throw new ORPCError("NOT_FOUND", { message: "Pengguna tidak ditemukan" });
    await db
      .insert(schema.accounts)
      .values({ userId: input.id, accountId: input.id, providerId: "credential", password: hash });
  }
  // The old password may have leaked: end every session.
  await signOutEverywhere(input.id);
  await audit(actor, "user.reset_password", "user", input.id);
  return { ok: true as const };
}

export async function resetTwoFactor(id: string, actor: Actor) {
  const updated = await db.transaction(async (tx) => {
    await tx.delete(schema.twoFactors).where(eq(schema.twoFactors.userId, id));
    return tx
      .update(schema.users)
      .set({ twoFactorEnabled: false })
      .where(eq(schema.users.id, id))
      .returning({ id: schema.users.id });
  });
  if (!updated.length) throw new ORPCError("NOT_FOUND", { message: "Pengguna tidak ditemukan" });
  await audit(actor, "user.reset_two_factor", "user", id);
  return { ok: true as const };
}

export async function removeUser(id: string, actor: Actor) {
  guardSelf(actor, id, "Anda tidak dapat menghapus akun sendiri.");
  const updated = await db
    .update(schema.users)
    .set({ deletedAt: new Date(), status: "suspended" })
    .where(and(eq(schema.users.id, id), sql`${schema.users.deletedAt} is null`))
    .returning({ id: schema.users.id });
  if (!updated.length) throw new ORPCError("NOT_FOUND", { message: "Pengguna tidak ditemukan" });
  await signOutEverywhere(id);
  afterAccountChange(id);
  await audit(actor, "user.remove", "user", id);
  return { ok: true as const };
}

// ---------------- Categories ----------------

export async function listCategories(): Promise<CategoryRow[]> {
  return rows<CategoryRow>(sql`
    with recursive tree as (
      select id, 1 as level, array[code] as path from ${schema.categories} where parent_id is null
      union all
      select c.id, t.level + 1, t.path || c.code from ${schema.categories} c join tree t on c.parent_id = t.id
    )
    select c.id, c.code, c.parent_id as "parentId", c.name, c.description, c.icon, c.color,
      c.sort_order as "sortOrder", c.is_active as "isActive", t.level, t.path,
      (select count(*) from ${schema.categories} k where k.parent_id = c.id)::int as children,
      (select count(*) from ${schema.reports} r where r.category_id = c.id and r.deleted_at is null)::int as reports
    from ${schema.categories} c join tree t on t.id = c.id
    order by t.path
  `);
}

/** A category cannot be moved under itself or one of its descendants. */
async function checkParent(id: string | null, parentId: string | null) {
  if (!parentId) return;
  const [parent] = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(eq(schema.categories.id, parentId));
  if (!parent) throw new ORPCError("BAD_REQUEST", { message: "Kategori induk tidak ditemukan" });
  if (!id) return;
  const [cycle] = await rows<{ id: string }>(sql`
    with recursive d as (
      select id from ${schema.categories} where id = ${id}
      union all select c.id from ${schema.categories} c join d on c.parent_id = d.id
    ) select id from d where id = ${parentId}
  `);
  if (cycle)
    throw new ORPCError("BAD_REQUEST", {
      message: "Kategori tidak boleh menjadi sub-kategori dari dirinya sendiri atau turunannya.",
    });
}

const categoryValues = (input: z.output<typeof createCategoryInput>) => ({
  code: input.code,
  parentId: input.parentId,
  name: input.name,
  description: blank(input.description),
  color: blank(input.color),
  sortOrder: input.sortOrder,
  isActive: input.isActive,
});

export async function createCategory(input: z.output<typeof createCategoryInput>, actor: Actor) {
  await checkParent(null, input.parentId);
  try {
    const [row] = await db
      .insert(schema.categories)
      .values(categoryValues(input))
      .returning({ id: schema.categories.id });
    if (!row) throw new Error("Category was not saved");
    await audit(actor, "category.create", "category", row.id, { code: input.code });
    return row;
  } catch (e) {
    rethrowConflict(e);
  }
}

export async function updateCategory(input: z.output<typeof updateCategoryInput>, actor: Actor) {
  await checkParent(input.id, input.parentId);
  try {
    const updated = await db
      .update(schema.categories)
      .set(categoryValues(input))
      .where(eq(schema.categories.id, input.id))
      .returning({ id: schema.categories.id });
    if (!updated.length) throw new ORPCError("NOT_FOUND", { message: "Kategori tidak ditemukan" });
  } catch (e) {
    rethrowConflict(e);
  }
  await audit(actor, "category.update", "category", input.id, {
    code: input.code,
    isActive: input.isActive,
  });
  return { ok: true as const };
}

export async function removeCategory(id: string, actor: Actor) {
  const [usage] = await rows<{ children: number; reports: number }>(sql`
    select
      (select count(*) from ${schema.categories} where parent_id = ${id})::int as children,
      (select count(*) from ${schema.reports} where category_id = ${id})::int as reports
  `);
  if (usage && (usage.children > 0 || usage.reports > 0)) {
    throw new ORPCError("CONFLICT", {
      message:
        "Kategori masih punya sub-kategori atau dipakai laporan. Nonaktifkan saja agar tidak bisa dipilih lagi.",
    });
  }
  const deleted = await db
    .delete(schema.categories)
    .where(eq(schema.categories.id, id))
    .returning({ code: schema.categories.code });
  if (!deleted.length) throw new ORPCError("NOT_FOUND", { message: "Kategori tidak ditemukan" });
  await audit(actor, "category.remove", "category", id, { code: deleted[0]?.code });
  return { ok: true as const };
}
