import { expo } from "@better-auth/expo";
import { schema } from "@fkdm/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "./db.ts";
import { passwordHasher } from "./password.ts";
import { sendEmail } from "./queue.ts";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";
const RESET_MINUTES = 60;

/** "8 Des 2026, 14.05 WIB" for emails. */
const wib = (d: Date) =>
  `${d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} WIB`;

/** Records a security event and tells the account owner their password changed. */
async function passwordChanged(
  user: { id: string; name: string; email: string },
  how: "reset" | "change",
  request?: Request,
) {
  await db.insert(schema.auditLogs).values({
    actorId: user.id,
    action: how === "reset" ? "auth.password_reset" : "auth.password_change",
    entityType: "user",
    entityId: user.id,
    ip: request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: request?.headers.get("user-agent") ?? null,
  });
  await sendEmail({
    template: "password-changed",
    to: user.email,
    data: { name: user.name, at: wib(new Date()), how },
  });
}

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
      twoFactor: schema.twoFactors,
    },
  }),
  // Ids come from the database default (uuidv7).
  advanced: { database: { generateId: false } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    password: passwordHasher,
    resetPasswordTokenExpiresIn: RESET_MINUTES * 60,
    // A reset means the old password may be known to someone else: sign out everywhere.
    revokeSessionsOnPasswordReset: true,
    // The link opens the web app's own page; it sends the token back to Better Auth.
    sendResetPassword: async ({ user, token }) => {
      await sendEmail({
        template: "reset-password",
        to: user.email,
        data: {
          name: user.name,
          url: `${WEB_URL}/reset-password?token=${encodeURIComponent(token)}`,
          expiresInMinutes: RESET_MINUTES,
        },
      });
    },
    onPasswordReset: ({ user }, request) => passwordChanged(user, "reset", request),
  },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      // Signed-in change (profile pages): same audit entry and notice as a reset.
      const user = ctx.context.session?.user;
      if (ctx.path === "/change-password" && !(ctx.context.returned instanceof Error) && user) {
        await passwordChanged(user, "change", ctx.request);
      }
    }),
  },
  user: {
    additionalFields: {
      code: { type: "string", input: false },
      role: { type: "string", input: false },
      status: { type: "string", input: false },
      // Not settable through Better Auth's own update-user endpoint: the region decides which
      // reports staff may see, and phone is validated by the profile endpoint.
      phone: { type: "string", required: false, input: false },
      regionCode: { type: "string", required: false, input: false },
    },
  },
  trustedOrigins: [process.env.WEB_URL ?? "http://localhost:3000", "fkdm://"],
  plugins: [
    expo(),
    // Optional TOTP (authenticator app) per account; backup codes for a lost phone.
    twoFactor({ issuer: "FKDM Jakarta", backupCodeOptions: { amount: 10 } }),
  ],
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
