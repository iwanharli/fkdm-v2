import { schema } from "@fkdm/db";
import { contract, type UserRole } from "@fkdm/shared";
import { implement, ORPCError } from "@orpc/server";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { getReport, listReports, reviewReport } from "./admin-reports.ts";
import { getAnalysis } from "./analysis.ts";
import type { Session } from "./auth.ts";
import { getDashboard } from "./dashboard.ts";
import { db } from "./db.ts";
import { getMapPoints, getRegionShapes } from "./map.ts";
import { listNotifications, markRead, unreadCount } from "./notifications.ts";
import { putReportFile, removeFiles, sniffType } from "./storage.ts";

export type Context = { session: Session | null };

const os = implement(contract).$context<Context>();

/** Procedures that need a signed-in, active user. */
const authed = os.$context<Context>().middleware(({ context, next }) => {
  // Also rejects sessions that were open before the account was suspended.
  const session = context.session;
  if (session?.user.status !== "active") throw new ORPCError("UNAUTHORIZED");
  return next({ context: { session } });
});

const STAFF_ROLES = ["admin", "superadmin", "viewer"];

/** Staff only. Superadmins see all regions; others only their own region (all if none is set). */
const staff = os.$context<{ session: Session }>().middleware(({ context, next }) => {
  const user = context.session.user;
  if (!STAFF_ROLES.includes(user.role)) throw new ORPCError("FORBIDDEN");
  const scopeCode = user.role === "superadmin" ? null : (user.regionCode ?? null);
  return next({ context: { scopeCode } });
});

const regionColumns = {
  code: schema.regions.code,
  name: schema.regions.name,
  level: schema.regions.level,
};

export const router = os.router({
  ping: os.ping.handler(({ input }) => ({
    message: `pong${input.name ? `, ${input.name}` : ""}`,
    at: new Date().toISOString(),
  })),

  me: os.me.use(authed).handler(({ context }) => {
    const { id, code, name, email, role, regionCode } = context.session.user;
    return { id, code, name, email, role: role as UserRole, regionCode: regionCode ?? null };
  }),

  categories: {
    list: os.categories.list.use(authed).handler(() =>
      db
        .select({
          id: schema.categories.id,
          code: schema.categories.code,
          parentId: schema.categories.parentId,
          name: schema.categories.name,
          description: schema.categories.description,
          color: schema.categories.color,
        })
        .from(schema.categories)
        .where(eq(schema.categories.isActive, true))
        .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.code)),
    ),
  },

  regions: {
    children: os.regions.children.use(authed).handler(({ input }) =>
      db
        .select(regionColumns)
        .from(schema.regions)
        .where(
          input.parentCode
            ? eq(schema.regions.parentCode, input.parentCode)
            : isNull(schema.regions.parentCode),
        )
        .orderBy(asc(schema.regions.name)),
    ),

    shapes: os.regions.shapes.use(authed).handler(({ input }) => getRegionShapes(input.parentCode)),

    locate: os.regions.locate.use(authed).handler(async ({ input }) => {
      const point = sql`ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)`;
      const found = await db
        .select(regionColumns)
        .from(schema.regions)
        .where(
          and(
            sql`${schema.regions.level} >= 2`,
            sql`ST_Contains(${schema.regions.boundary}, ${point})`,
          ),
        );
      const at = (level: number) => found.find((r) => r.level === level) ?? null;
      return { city: at(2), district: at(3), village: at(4) };
    }),
  },

  reports: {
    create: os.reports.create.use(authed).handler(async ({ input, context }) => {
      const [category] = await db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(
          and(eq(schema.categories.id, input.categoryId), eq(schema.categories.isActive, true)),
        );
      if (!category) throw new ORPCError("BAD_REQUEST", { message: "Kategori tidak ditemukan" });
      const [child] = await db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(
          and(eq(schema.categories.parentId, category.id), eq(schema.categories.isActive, true)),
        )
        .limit(1);
      if (child)
        throw new ORPCError("BAD_REQUEST", { message: "Pilih sub-kategori yang paling spesifik" });

      // The schema already enforced GPS accuracy, freshness and the 50 m rule.
      const { location, reporterLocation } = input;
      if (!location || !reporterLocation)
        throw new ORPCError("BAD_REQUEST", { message: "Lokasi wajib diisi" });

      // Region comes from the incident point, never from the client: the deepest region containing it.
      const point = sql`ST_SetSRID(ST_MakePoint(${location.lng}, ${location.lat}), 4326)`;
      const [region] = await db
        .select({ code: schema.regions.code })
        .from(schema.regions)
        .where(
          and(
            sql`${schema.regions.level} >= 2`,
            sql`ST_Contains(${schema.regions.boundary}, ${point})`,
          ),
        )
        .orderBy(desc(schema.regions.level))
        .limit(1);
      if (!region)
        throw new ORPCError("BAD_REQUEST", {
          message: "Titik kejadian berada di luar wilayah Jakarta",
        });

      // Check every file's real content before writing anything.
      const files = await Promise.all(
        input.attachments.map(async (file) => {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const mimeType = sniffType(bytes);
          if (!mimeType) {
            throw new ORPCError("BAD_REQUEST", {
              message: `File "${file.name}" bukan foto atau PDF yang valid`,
            });
          }
          return { bytes, mimeType, name: file.name.slice(0, 200) };
        }),
      );

      const written: string[] = [];
      try {
        return await db.transaction(async (tx) => {
          const reporterId = context.session.user.id;
          const [report] = await tx
            .insert(schema.reports)
            .values({
              reporterId,
              categoryId: category.id,
              customCategory: input.customCategory || null,
              title: input.title,
              description: input.description,
              occurredAt: input.occurredAt,
              locationText: input.locationText,
              location: { x: location.lng, y: location.lat },
              reporterLocation: { x: reporterLocation.lng, y: reporterLocation.lat },
              reporterLocationAccuracy: reporterLocation.accuracy,
              reporterLocatedAt: reporterLocation.capturedAt,
              regionCode: region.code,
              suggestedAction: input.suggestedAction || null,
              stakeholder: input.stakeholder || null,
              urgency: input.urgency,
            })
            .returning({ id: schema.reports.id, code: schema.reports.code });
          if (!report) throw new Error("Report was not saved");

          await tx.insert(schema.reportEvents).values({
            reportId: report.id,
            actorId: reporterId,
            type: "created",
            toStatus: "submitted",
          });

          for (const f of files) {
            const storageKey = await putReportFile(f.bytes, f.mimeType);
            written.push(storageKey);
            await tx.insert(schema.reportAttachments).values({
              reportId: report.id,
              uploadedBy: reporterId,
              storageKey,
              originalName: f.name,
              mimeType: f.mimeType,
              sizeBytes: f.bytes.byteLength,
            });
          }
          return { code: report.code };
        });
      } catch (error) {
        // The rows were rolled back; remove the files that were already written.
        await removeFiles(written);
        throw error;
      }
    }),
    mine: os.reports.mine
      .use(authed)
      .handler(({ input, context }) => listReports({ reporterId: context.session.user.id }, input)),

    get: os.reports.get.use(authed).handler(async ({ input, context }) => {
      const userId = context.session.user.id;
      const report = await getReport(input.code, { reporterId: userId }, false);
      // Reporters see "Petugas FKDM", not the names of individual staff members.
      const staff = "Petugas FKDM";
      return {
        ...report,
        reviewer: report.reviewer ? { ...report.reviewer, name: staff } : null,
        events: report.events.map((e) => (e.type === "created" ? e : { ...e, actorName: staff })),
      };
    }),
  },

  notifications: {
    list: os.notifications.list
      .use(authed)
      .handler(({ input, context }) =>
        listNotifications(context.session.user.id, input.page, input.pageSize),
      ),
    unread: os.notifications.unread
      .use(authed)
      .handler(({ context }) => unreadCount(context.session.user.id)),
    markRead: os.notifications.markRead
      .use(authed)
      .handler(({ input, context }) => markRead(context.session.user.id, input.ids)),
  },

  admin: {
    dashboard: os.admin.dashboard
      .use(authed)
      .use(staff)
      .handler(({ input, context }) => getDashboard(context.scopeCode, input.days)),
    analysis: os.admin.analysis
      .use(authed)
      .use(staff)
      .handler(({ input, context }) => getAnalysis(context.scopeCode, input)),
    mapPoints: os.admin.mapPoints
      .use(authed)
      .use(staff)
      .handler(({ input, context }) => getMapPoints(context.scopeCode, input)),
    reports: {
      list: os.admin.reports.list
        .use(authed)
        .use(staff)
        .handler(({ input, context }) => listReports({ scopeCode: context.scopeCode }, input)),
      get: os.admin.reports.get
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          getReport(
            input.code,
            { scopeCode: context.scopeCode },
            context.session.user.role !== "viewer",
          ),
        ),
      review: os.admin.reports.review
        .use(authed)
        .use(staff)
        .handler(({ input, context }) => {
          // Viewers (pemantau) may read but not decide.
          if (context.session.user.role === "viewer") throw new ORPCError("FORBIDDEN");
          return reviewReport(input, context.scopeCode, context.session.user.id);
        }),
    },
  },
});
