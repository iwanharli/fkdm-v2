import { schema } from "@fkdm/db";
import { isStaff, z } from "@fkdm/shared";
import { and, eq, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { auth } from "../auth.ts";
import { db } from "../db.ts";
import { passwordHasher } from "../password.ts";
import { rateLimiter } from "../rate-limit.ts";
import { account, chatLoginUrl } from "./chat.ts";
import { codeFromMxid } from "./rooms.ts";
import { getMatrix } from "./synapse.ts";

const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";

/**
 * GET /chat/open[?room=#alias or !id]: logs the signed-in user into the chat client and
 * redirects there. A plain link (not fetch) so browsers never block it as a pop-up.
 */
export const chatOpen = new Hono().get("/", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  const user = session?.user;
  if (user?.status !== "active") return c.redirect(`${WEB_URL}/login`);
  const back = `${WEB_URL}${isStaff(user.role) ? "/admin/chat" : "/chat"}`;
  const room = c.req.query("room");
  const validRoom = room && /^[#!][^\s/]{1,254}$/.test(room) ? room : undefined;
  try {
    const url = await chatLoginUrl(
      { id: user.id, code: user.code, name: user.name, regionCode: user.regionCode ?? null },
      validRoom,
    );
    c.header("cache-control", "no-store");
    c.header("referrer-policy", "no-referrer");
    return c.redirect(url);
  } catch (error) {
    console.error("opening chat failed", user.code, error);
    return c.redirect(`${back}/gagal`);
  }
});

const credentials = z.object({
  user: z.object({ id: z.string().max(300), password: z.string().min(1).max(200) }),
});
// Per account only: every request comes from the homeserver, so its IP says nothing.
const tooManyForUser = rateLimiter(10, 10 * 60_000);
const failed = { auth: { success: false } };

/**
 * Password check for the homeserver's REST password provider (v1-compatible path): people
 * sign into the chat app with their FKDM member code and password. Only active FKDM users
 * whose chat account exists (opened the chat from FKDM once) may log in.
 */
export const checkCredentials = new Hono().post(
  "/_matrix-internal/identity/v1/check_credentials",
  async (c) => {
    const m = await getMatrix();
    const parsed = credentials.safeParse(await c.req.json().catch(() => null));
    if (!m || !parsed.success) return c.json(failed);
    const { id, password } = parsed.data.user;
    const code = codeFromMxid(id.toLowerCase(), m.serverName);
    if (!code) return c.json(failed);
    if (tooManyForUser(code)) return c.json(failed);

    const [user] = await db
      .select({ name: schema.users.name, hash: schema.accounts.password })
      .from(schema.users)
      .innerJoin(
        schema.accounts,
        and(
          eq(schema.accounts.userId, schema.users.id),
          eq(schema.accounts.providerId, "credential"),
        ),
      )
      .where(
        and(
          eq(sql`lower(${schema.users.code})`, code),
          eq(schema.users.status, "active"),
          isNull(schema.users.deletedAt),
        ),
      );
    if (!user?.hash || !(await passwordHasher.verify({ hash: user.hash, password })))
      return c.json(failed);
    const existing = await account(m, id.toLowerCase()).catch(() => null);
    if (!existing || existing.deactivated) return c.json(failed);
    return c.json({
      auth: { success: true, mxid: id.toLowerCase(), profile: { displayname: user.name } },
    });
  },
);
