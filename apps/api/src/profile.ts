// The signed-in account's own profile. Name and phone only: email, role and region decide
// access, so a superadmin changes them (management.ts).
import { schema } from "@fkdm/db";
import type { Profile, profileInput, z } from "@fkdm/shared";
import { ORPCError } from "@orpc/server";
import { eq, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { audit, blank, rethrowConflict } from "./management.ts";
import { afterAccountChange } from "./matrix/chat.ts";
import { rows } from "./sql.ts";

export async function getProfile(userId: string): Promise<Profile> {
  const [p] = await rows<Profile>(sql`
    select u.id, u.code, u.name, u.email, u.phone, u.role, u.region_code as "regionCode",
      u.created_at as "createdAt",
      (select string_agg(r.name, ' › ' order by length(r.code))
         from ${schema.regions} r
         where u.region_code is not null and (length(r.code) > 2 or u.region_code = r.code)
           and u.region_code like r.code || '%') as "regionName"
    from ${schema.users} u where u.id = ${userId}
  `);
  if (!p) throw new ORPCError("NOT_FOUND");
  return { ...p, createdAt: new Date(p.createdAt) };
}

export async function updateProfile(userId: string, input: z.output<typeof profileInput>) {
  const changes = { name: input.name, phone: blank(input.phone) };
  try {
    await db.update(schema.users).set(changes).where(eq(schema.users.id, userId));
  } catch (e) {
    rethrowConflict(e);
  }
  await audit({ id: userId }, "profile.update", "user", userId, changes);
  afterAccountChange(userId); // Chat display name follows the profile.
  return { ok: true as const };
}
