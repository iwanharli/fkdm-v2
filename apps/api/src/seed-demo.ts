// Demo pelapor for local development. Safe to run again: it resets the password.
// Staff accounts (superadmin, admin, viewer) come from src/create-account.ts; a demo "ADMIN"
// would clash with the "admin" account, since sign-in ignores letter case.
// Usage: pnpm --filter @fkdm/api seed:demo   (or ./run.sh demo)
import { schema } from "@fkdm/db";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { db } from "./db.ts";

if (process.env.NODE_ENV === "production")
  throw new Error("Demo accounts are for development only");

// A public preview sets DEMO_PASSWORD to something strong; the default is for local development only.
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "demo1234";

const DEMO_USERS = [
  {
    code: "RELAWAN",
    name: "Pelapor Demo",
    email: "relawan@fkdm.test",
    role: "member",
    regionCode: "31.74.02.1006",
  },
] as const;

const password = await hashPassword(DEMO_PASSWORD);

for (const u of DEMO_USERS) {
  const values = { ...u, status: "active" as const, emailVerified: true, deletedAt: null };
  const [user] = await db
    .insert(schema.users)
    .values(values)
    .onConflictDoUpdate({ target: schema.users.code, set: values })
    .returning({ id: schema.users.id });
  if (!user) throw new Error(`Demo user ${u.code} was not saved`);

  await db
    .delete(schema.accounts)
    .where(and(eq(schema.accounts.userId, user.id), eq(schema.accounts.providerId, "credential")));
  await db
    .insert(schema.accounts)
    .values({ userId: user.id, accountId: user.id, providerId: "credential", password });
  console.log(
    `${u.role.padEnd(10)} ID Anggota: ${u.code.padEnd(8)} email: ${u.email.padEnd(18)} sandi: ${DEMO_PASSWORD}`,
  );
}

await db.$client.end();
