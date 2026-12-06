import { expo } from "@better-auth/expo";
import { schema } from "@fkdm/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "./db.ts";
import { passwordHasher } from "./password.ts";

export const auth = betterAuth({
  baseURL: process.env.API_URL ?? "http://localhost:4000",
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  // Ids come from the database default (uuidv7).
  advanced: { database: { generateId: false } },
  emailAndPassword: { enabled: true, minPasswordLength: 8, password: passwordHasher },
  user: {
    additionalFields: {
      code: { type: "string", input: false },
      role: { type: "string", input: false },
      status: { type: "string", input: false },
      phone: { type: "string", required: false },
      regionCode: { type: "string", required: false },
    },
  },
  trustedOrigins: [process.env.WEB_URL ?? "http://localhost:3000", "fkdm://"],
  plugins: [expo()],
  databaseHooks: {
    session: {
      create: {
        // Suspended or deleted accounts cannot start a session.
        before: async (session) => {
          const [user] = await db
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(
              and(
                eq(schema.users.id, session.userId),
                eq(schema.users.status, "active"),
                isNull(schema.users.deletedAt),
              ),
            );
          if (!user) return false;
        },
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
