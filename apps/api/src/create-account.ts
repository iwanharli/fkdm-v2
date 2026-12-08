// Creates or resets one account from the command line (e.g. the province accounts after the
// v1 migration). The password comes from the environment so it never lands in shell history
// files or the repository. Safe to run again: it updates the account with the same code.
//
//   ACCOUNT_PASSWORD=… node --env-file=../../.env --import tsx src/create-account.ts \
//     <code> <role> <regionCode|-> "<name>" [email]
//
// Without an email the account gets the undeliverable placeholder (sign in with the code).
import { schema } from "@fkdm/db";
import { placeholderEmail, type UserRole, userRoles } from "@fkdm/shared";
import { hashPassword } from "better-auth/crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./db.ts";

const [code, role, region, name, email] = process.argv.slice(2);
const password = process.env.ACCOUNT_PASSWORD;
if (!code || !role || !region || !name || !password)
  throw new Error(
    'Usage: ACCOUNT_PASSWORD=… create-account.ts <code> <role> <regionCode|-> "<name>" [email]',
  );
if (!userRoles.includes(role as UserRole))
  throw new Error(`Role must be one of ${userRoles.join(", ")}`);
if (password.length < 8) throw new Error("Password must be at least 8 characters");

// Sign-in matches codes case-insensitively: refuse a code another active account already has.
const [clash] = await db
  .select({ code: schema.users.code })
  .from(schema.users)
  .where(
    and(
      sql`lower(${schema.users.code}) = ${code.toLowerCase()}`,
      sql`${schema.users.code} <> ${code}`,
    ),
  );
if (clash) throw new Error(`Code "${code}" clashes with existing account "${clash.code}"`);

const values = {
  code,
  name,
  email: email ?? placeholderEmail(code),
  emailVerified: !!email,
  role: role as UserRole,
  regionCode: region === "-" ? null : region,
  status: "active" as const,
  deletedAt: null,
};
const [user] = await db
  .insert(schema.users)
  .values(values)
  .onConflictDoUpdate({ target: schema.users.code, set: values })
  .returning({ id: schema.users.id });
if (!user) throw new Error(`Account ${code} was not saved`);

const hash = await hashPassword(password);
await db
  .delete(schema.accounts)
  .where(and(eq(schema.accounts.userId, user.id), eq(schema.accounts.providerId, "credential")));
await db
  .insert(schema.accounts)
  .values({ userId: user.id, accountId: user.id, providerId: "credential", password: hash });
await db
  .insert(schema.auditLogs)
  .values({
    actorId: null,
    action: "user.create_cli",
    entityType: "user",
    entityId: user.id,
    meta: { code, role },
  });
console.log(`${role.padEnd(10)} ${code} (${name}) siap`);
await db.$client.end();
