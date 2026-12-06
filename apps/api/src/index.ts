import { serve } from "@hono/node-server";
import { RPCHandler } from "@orpc/server/fetch";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { auth } from "./auth.ts";
import { router } from "./router.ts";

const rpc = new RPCHandler(router);
const app = new Hono();

app.use(logger());
app.use("*", cors({ origin: process.env.WEB_URL ?? "http://localhost:3000", credentials: true }));

app.get("/health", (c) => c.json({ status: "ok" }));

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.use("/rpc/*", async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  const { matched, response } = await rpc.handle(c.req.raw, {
    prefix: "/rpc",
    context: { session },
  });
  if (matched) return c.newResponse(response.body, response);
  await next();
});

const port = Number(process.env.API_PORT ?? 4000);
serve({ fetch: app.fetch, port }, () => console.log(`API listening on http://localhost:${port}`));
