import { contract, type UserRole } from "@fkdm/shared";
import { implement, ORPCError } from "@orpc/server";
import type { Session } from "./auth.ts";

export type Context = { session: Session | null };

const os = implement(contract).$context<Context>();

/** Procedures that need a signed-in, active user. */
const authed = os.$context<Context>().middleware(({ context, next }) => {
  // Also rejects sessions that were open before the account was suspended.
  const session = context.session;
  if (session?.user.status !== "active") throw new ORPCError("UNAUTHORIZED");
  return next({ context: { session } });
});

export const router = os.router({
  ping: os.ping.handler(({ input }) => ({
    message: `pong${input.name ? `, ${input.name}` : ""}`,
    at: new Date().toISOString(),
  })),

  me: os.me.use(authed).handler(({ context }) => {
    const { id, code, name, email, role, regionCode } = context.session.user;
    return { id, code, name, email, role: role as UserRole, regionCode: regionCode ?? null };
  }),
});
