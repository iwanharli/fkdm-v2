import { expo } from "@better-auth/expo";
import { schema } from "@fkdm/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { googleClient } from "./google-auth.ts";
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

/**
 * Google sign-in, when a client is set (Pengaturan sistem › Login Google or GOOGLE_CLIENT_*; see
 * google-auth.ts). An account whose email is verified signs in with the Google account of that
 * same email directly (linked on first use). An unverified account links Google from its biodata
 * first (that verifies its email). Google never creates accounts: unknown Google accounts are
 * refused.
 */
export { googleEnabled } from "./google-auth.ts";

/** Email claims from a Google ID token. It came straight from Google's token endpoint. */
function googleEmail(idToken: string | null | undefined): string | null {
  const payload = idToken?.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return claims.email_verified === true && typeof claims.email === "string"
      ? claims.email.toLowerCase()
      : null;
  } catch {
    return null;
  }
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
  // Getters: Better Auth reads these on each Google call, so a saved change applies at once.
  socialProviders: {
    google: {
      get clientId() {
        return googleClient()?.clientId ?? "";
      },
      get clientSecret() {
        return googleClient()?.clientSecret ?? "";
      },
      prompt: "select_account",
      disableImplicitSignUp: true,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      // The Google email becomes the account email (see the account hooks below).
      allowDifferentEmails: true,
      // Signing in with Google links by matching email only when both sides are verified:
      // Google's email_verified and the account's own emailVerified (requireLocalEmailVerified).
      disableImplicitLinking: false,
      requireLocalEmailVerified: true,
    },
  },
  plugins: [
    expo(),
    // Optional TOTP (authenticator app) per account; backup codes for a lost phone.
    twoFactor({ issuer: "FKDM Jakarta", backupCodeOptions: { amount: 10 } }),
  ],
  databaseHooks: {
    account: {
      create: {
        // Linking Google: its verified email must not belong to another account.
        before: async (account) => {
          if (account.providerId !== "google") return;
          const email = googleEmail(account.idToken);
          if (!email) return false;
          const [other] = await db
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(
              and(
                sql`lower(${schema.users.email}) = ${email}`,
                ne(schema.users.id, account.userId),
              ),
            );
          if (other) return false;
        },
        // ...and becomes the account's verified email.
        after: async (account) => {
          if (account.providerId !== "google") return;
          const email = googleEmail(account.idToken);
          if (email)
            await db
              .update(schema.users)
              .set({ email, emailVerified: true })
              .where(eq(schema.users.id, account.userId));
        },
      },
    },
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
