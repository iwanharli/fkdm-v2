import { serve } from "@hono/node-server";
import { ORPCError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { auth } from "./auth.ts";
import { confirmEmail } from "./change-email.ts";
import { displayPhoto } from "./display-photo.ts";
import { exportsRoute } from "./exports/routes.ts";
import { forgotPassword, resetPasswordStatus } from "./forgot-password.ts";
import { refreshGoogle } from "./google-auth.ts";
import { audit } from "./management.ts";
import { pushGateway } from "./matrix/push.ts";
import { chatOpen, checkCredentials } from "./matrix/routes.ts";
import { exifTable } from "./photos.ts";
import { readAvatar, saveAvatar } from "./profile.ts";
import { canDownloadOriginal, canOpenAttachment } from "./reports.ts";
import { router } from "./router.ts";
import { applySentry, reportError } from "./sentry.ts";
import { signIn } from "./sign-in.ts";
import { readReportFile, sniffType } from "./storage.ts";

const rpc = new RPCHandler(router, {
  // Unexpected errors (not the ones we throw on purpose for the user) go to Sentry.
  clientInterceptors: [
    async ({ next }) => {
      try {
        return await next();
      } catch (error) {
        if (!(error instanceof ORPCError) || error.status >= 500) reportError(error, "rpc");
        throw error;
      }
    },
  ],
});
const app = new Hono();
app.onError((error, c) => {
  reportError(error, c.req.path);
  console.error(error);
  return c.json({ message: "Terjadi kesalahan di server." }, 500);
});

app.use(logger());
app.use(
  "*",
  cors({
    origin: process.env.WEB_URL ?? "http://localhost:3000",
    credentials: true,
    exposeHeaders: ["content-disposition"],
  }),
);

app.get("/health", (c) => c.json({ status: "ok" }));

// Unified sign-in and password reset request (member code or email); other Better Auth
// endpoints (reset-password, change-password, sessions) stay under /api/auth.
app.route("/auth/sign-in", signIn);
app.route("/auth/forgot-password", forgotPassword);
app.route("/auth/reset-password-status", resetPasswordStatus);
app.route("/auth/confirm-email", confirmEmail);
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// PDF, Excel and CSV downloads.
app.route("/exports", exportsRoute);

// Matrix chat: open the chat client signed in, and the homeserver's password check.
app.route("/chat/open", chatOpen);
app.route("/matrix/check-password", checkCredentials);
// The homeserver tells us about chat messages for each user (push gateway, see matrix/push.ts).
app.route("/", pushGateway);

// Profile photos: any signed-in account may see them (they appear next to names in the app).
app.get("/files/avatar/:userId", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (session?.user.status !== "active") return c.json({ message: "Unauthorized" }, 401);
  const userId = c.req.param("userId");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return c.json({ message: "Not found" }, 404);
  const bytes = await readAvatar(userId).catch(() => null);
  if (!bytes) return c.json({ message: "Not found" }, 404);
  return c.body(new Uint8Array(bytes), 200, {
    "content-type": "image/webp",
    // The URL carries a version, so a new photo is a new URL.
    "cache-control": "private, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  });
});

// Upload one's own profile photo (JPEG, PNG or WebP up to 5 MB).
app.post("/files/avatar", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (session?.user.status !== "active") return c.json({ message: "Unauthorized" }, 401);
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return c.json({ message: "Pilih foto terlebih dahulu." }, 400);
  if (file.size > 5 * 1024 * 1024) return c.json({ message: "Foto maksimal 5 MB." }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type?.startsWith("image/"))
    return c.json({ message: "Foto harus berformat JPG, PNG, atau WebP." }, 415);
  const image = await saveAvatar(session.user.id, bytes).catch(() => null);
  if (!image) return c.json({ message: "Foto tidak dapat diproses. Coba foto lain." }, 422);
  return c.json({ image });
});

// Report attachments: only the reporter or staff responsible for the report's region.
app.get("/files/:id", async (c) => {
  const id = c.req.param("id");
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (session?.user.status !== "active") return c.json({ message: "Unauthorized" }, 401);
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const file = isUuid ? await canOpenAttachment(id, session.user) : null;
  if (!file) return c.json({ message: "Not found" }, 404);
  // Photos are shown watermarked and without metadata; documents as uploaded.
  const photo = file.mimeType.startsWith("image/");
  const bytes = photo
    ? await displayPhoto(id).catch(() => null)
    : await readReportFile(file.storageKey).catch(() => null);
  if (!bytes) return c.json({ message: "Not found" }, 404);
  const name = photo ? `${file.name.replace(/\.[^.]+$/, "")}.webp` : file.name;
  return c.body(new Uint8Array(bytes), 200, {
    "content-type": photo ? "image/webp" : file.mimeType,
    "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
    "cache-control": "private, max-age=3600",
    "x-content-type-options": "nosniff",
  });
});

// Every EXIF tag of the original photo, for admins and superadmins (same rule as the original).
app.get("/files/:id/exif", async (c) => {
  const id = c.req.param("id");
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (session?.user.status !== "active") return c.json({ message: "Unauthorized" }, 401);
  if (!canDownloadOriginal(session.user.role)) return c.json({ message: "Forbidden" }, 403);
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const file = isUuid ? await canOpenAttachment(id, session.user) : null;
  if (!file?.mimeType.startsWith("image/")) return c.json({ message: "Not found" }, 404);
  const bytes = await readReportFile(file.storageKey).catch(() => null);
  if (!bytes) return c.json({ message: "Not found" }, 404);
  c.header("cache-control", "private, no-store");
  return c.json({ groups: await exifTable(bytes) });
});

// The untouched upload (EXIF included) for admins and superadmins; every download is logged.
app.get("/files/:id/original", async (c) => {
  const id = c.req.param("id");
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (session?.user.status !== "active") return c.json({ message: "Unauthorized" }, 401);
  if (!canDownloadOriginal(session.user.role)) return c.json({ message: "Forbidden" }, 403);
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const file = isUuid ? await canOpenAttachment(id, session.user) : null;
  if (!file) return c.json({ message: "Not found" }, 404);
  const bytes = await readReportFile(file.storageKey).catch(() => null);
  if (!bytes) return c.json({ message: "Not found" }, 404);
  await audit(session.user, "attachment.download_original", "report_attachment", id, {
    report: file.reportCode,
  });
  return c.body(new Uint8Array(bytes), 200, {
    "content-type": file.mimeType,
    "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  });
});

// 5 attachments x 10 MB plus form fields.
app.use("/rpc/*", bodyLimit({ maxSize: 55 * 1024 * 1024 }));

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
// Error reports (Pengaturan › Sentry or SENTRY_DSN).
await applySentry().catch((e) => console.error("Sentry settings:", e));
// The Google client saved in Pengaturan (if any) before the first sign-in.
await refreshGoogle().catch((e) => console.error("Google settings:", e));
serve({ fetch: app.fetch, port }, () => console.log(`API listening on http://localhost:${port}`));
