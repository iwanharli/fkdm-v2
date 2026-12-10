import { loadRules, schema } from "@fkdm/db";
import { contract, isCoordinator, isStaff, seesSensitive, type UserRole } from "@fkdm/shared";
import { implement, ORPCError } from "@orpc/server";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { listAgencies, listAgencyBriefs, removeAgency, saveAgency } from "./agencies.ts";
import { aiUsageReport, getAiSettings, revealAiKey, runAi, saveAi, testAi } from "./ai-settings.ts";
import { getAnalysis, listAiSummaries } from "./analysis.ts";
import { createAlert, endAlert, listAlerts } from "./area-alerts.ts";
import { listAudit } from "./audit-log.ts";
import type { Session } from "./auth.ts";
import { biodataMissing, getBiodata, saveBiodata } from "./biodata.ts";
import {
  cancelEmailChange,
  pendingEmailChange,
  requestEmailChange,
  sendEmailVerification,
} from "./change-email.ts";
import {
  allPages,
  deletePage,
  deleteRelease,
  getSettings,
  helpContent,
  listReleases,
  publicPage,
  saveFaq,
  savePage,
  saveRelease,
  saveRules,
  saveUrgentEmails,
} from "./content.ts";
import { getDashboard } from "./dashboard.ts";
import { db } from "./db.ts";
import { earlyWarning } from "./early-warning.ts";
import {
  getGeocodeSettings,
  revealGeocodeKey,
  saveGeocode,
  streetAt,
  testGeocode,
} from "./geocode.ts";
import { googleEnabled } from "./google-auth.ts";
import { getGoogleSettings, saveGoogle, testGoogle } from "./google-settings.ts";
import { issueReports, listIssues } from "./issues.ts";
import { getMailSettings, saveMail, testMail } from "./mail-settings.ts";
import {
  createCategory,
  createUser,
  listCategories,
  listUsers,
  removeCategory,
  removeUser,
  resetPassword,
  resetTwoFactor,
  updateCategory,
  updateUser,
} from "./management.ts";
import { getMapPoints, getRegionShape, getRegionShapes } from "./map.ts";
import { chatSession } from "./matrix/chat.ts";
import { chatRoomMembers, chatRooms } from "./matrix/manage.ts";
import {
  chatHandover,
  createChatRooms,
  getChatSettings,
  revealChatHashKey,
  saveChat,
  testChat,
} from "./matrix/settings.ts";
import { reportCards, shareReport, shareTargets } from "./matrix/share.ts";
import { chatStatus } from "./matrix/status.ts";
import { memberDashboard } from "./member-dashboard.ts";
import { getMember, listMembers } from "./members.ts";
import {
  listNotifications,
  markRead,
  pushKey,
  subscribePush,
  unreadCount,
  unsubscribePush,
} from "./notifications.ts";
import { regionPerformance } from "./performance.ts";
import {
  getPrefs,
  getProfile,
  myActivity,
  myPerformance,
  myReports,
  mySecurity,
  removeAvatar,
  savePrefs,
  setAvatarPreset,
  updateProfile,
} from "./profile.ts";
import { rateLimiter } from "./rate-limit.ts";
import {
  addComment,
  assignCandidates,
  assignVolunteers,
  unassignVolunteer,
} from "./report-collab.ts";
import {
  createReport,
  getReport,
  listReports,
  listReviewers,
  nearbyReports,
  reporterRecord,
  reviewQueue,
  reviewReport,
  searchReporters,
  similarReports,
  staffScope,
} from "./reports.ts";
import {
  getSentry,
  getTurnstile,
  publicSecurityConfig,
  saveSentry,
  saveTurnstile,
  testSentry,
  testTurnstile,
} from "./security-settings.ts";
import { similarGroups } from "./similar-groups.ts";
import { importUsers, regionOptions } from "./user-import.ts";

export type Context = { session: Session | null };

/**
 * The volunteer pages always open reports as a volunteer, even for staff who use them (staff
 * work on reports in the panel), so they only see their own and tagged reports there.
 */
const memberViewer = (user: Session["user"]) =>
  isStaff(user.role) ? { id: user.id, role: "member", regionCode: null } : user;

const os = implement(contract).$context<Context>();

// Each chat session costs the homeserver an account check and a token: a page reload reuses one.
const chatSessionLimit = rateLimiter(20, 60 * 60_000);
const shareLimit = rateLimiter(30, 60 * 60_000);

/** Procedures that need a signed-in, active user. */
const authed = os.$context<Context>().middleware(({ context, next }) => {
  // Also rejects sessions that were open before the account was suspended.
  const session = context.session;
  if (session?.user.status !== "active") throw new ORPCError("UNAUTHORIZED");
  return next({ context: { session } });
});

/** Staff only; adds the region they may see. */
const staff = os.$context<{ session: Session }>().middleware(({ context, next }) => {
  const user = context.session.user;
  if (!isStaff(user.role)) throw new ORPCError("FORBIDDEN");
  return next({ context: { scopeCode: staffScope(user), seesSensitive: seesSensitive(user) } });
});

/** Pelapor only: reports are filed by volunteers; staff review them in the panel. */
const pelaporOnly = os.$context<{ session: Session }>().middleware(async ({ context, next }) => {
  if (context.session.user.role !== "member")
    throw new ORPCError("FORBIDDEN", { message: "Hanya pelapor yang dapat membuat laporan" });
  // A pelapor files reports only with complete biodata (NIK, contact, birth data).
  const missing = await biodataMissing(context.session.user.id, "member");
  if (missing.length)
    throw new ORPCError("PRECONDITION_FAILED", {
      message: `Lengkapi biodata dulu: ${missing.join(", ")}`,
      data: { missing },
    });
  return next();
});

/** Superadmins only (user and category management). */
const superadmin = os.$context<{ session: Session }>().middleware(({ context, next }) => {
  if (context.session.user.role !== "superadmin") throw new ORPCError("FORBIDDEN");
  return next({ context: { actor: { id: context.session.user.id } } });
});

const regionColumns = {
  code: schema.regions.code,
  name: schema.regions.name,
  level: schema.regions.level,
};

export const router = os.router({
  signInOptions: os.signInOptions.handler(async () => ({
    google: googleEnabled(),
    ...(await publicSecurityConfig()),
  })),
  ping: os.ping.handler(({ input }) => ({
    message: `pong${input.name ? `, ${input.name}` : ""}`,
    at: new Date().toISOString(),
  })),

  profile: {
    get: os.profile.get.use(authed).handler(({ context }) => getProfile(context.session.user.id)),
    biodata: os.profile.biodata
      .use(authed)
      .handler(({ context }) => getBiodata(context.session.user.id)),
    saveBiodata: os.profile.saveBiodata
      .use(authed)
      .handler(({ input, context }) => saveBiodata(context.session.user.id, input)),
    update: os.profile.update
      .use(authed)
      .handler(({ input, context }) => updateProfile(context.session.user.id, input)),
    prefs: os.profile.prefs.use(authed).handler(({ context }) => getPrefs(context.session.user.id)),
    savePrefs: os.profile.savePrefs
      .use(authed)
      .handler(({ input, context }) => savePrefs(context.session.user.id, input)),
    performance: os.profile.performance
      .use(authed)
      .use(staff)
      .handler(({ context }) => myPerformance(context.session.user.id, context.scopeCode)),
    reports: os.profile.reports
      .use(authed)
      .handler(({ context }) => myReports(context.session.user.id)),
    activity: os.profile.activity
      .use(authed)
      .handler(({ input, context }) =>
        myActivity(
          context.session.user.id,
          isStaff(context.session.user.role),
          input.page,
          input.pageSize,
        ),
      ),
    security: os.profile.security
      .use(authed)
      .handler(({ context }) => mySecurity(context.session.user.id)),
    removeAvatar: os.profile.removeAvatar
      .use(authed)
      .handler(({ context }) => removeAvatar(context.session.user.id)),
    setAvatarPreset: os.profile.setAvatarPreset
      .use(authed)
      .handler(({ input, context }) => setAvatarPreset(context.session.user.id, input.preset)),
    emailChange: os.profile.emailChange
      .use(authed)
      .handler(({ context }) => pendingEmailChange(context.session.user.id)),
    requestEmailChange: os.profile.requestEmailChange
      .use(authed)
      .handler(({ input, context }) => requestEmailChange(context.session.user.id, input)),
    cancelEmailChange: os.profile.cancelEmailChange
      .use(authed)
      .handler(({ context }) => cancelEmailChange(context.session.user.id)),
    verifyEmail: os.profile.verifyEmail
      .use(authed)
      .handler(({ context }) => sendEmailVerification(context.session.user.id)),
  },

  me: os.me.use(authed).handler(async ({ context }) => {
    const { id, code, name, email, role, regionCode } = context.session.user;
    // From the database: the session's cached copy may predate a new photo.
    const [row] = await db
      .select({ image: schema.users.image })
      .from(schema.users)
      .where(eq(schema.users.id, id));
    return {
      image: row?.image ?? null,
      id,
      code,
      name,
      email,
      role: role as UserRole,
      regionCode: regionCode ?? null,
      biodataMissing: await biodataMissing(id, role),
    };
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
    shape: os.regions.shape.use(authed).handler(({ input }) => getRegionShape(input.code)),

    street: os.regions.street
      .use(authed)
      .handler(({ input, context }) => streetAt(input.lat, input.lng, context.session.user.id)),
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
    create: os.reports.create
      .use(authed)
      .use(pelaporOnly)
      .handler(({ input, context }) => createReport(input, context.session.user.id)),
    nearby: os.reports.nearby
      .use(authed)
      .use(pelaporOnly)
      .handler(({ input, context }) => nearbyReports(input, context.session.user.id)),
    dashboard: os.reports.dashboard
      .use(authed)
      .handler(({ context }) =>
        memberDashboard(context.session.user.id, context.session.user.regionCode ?? null),
      ),
    mine: os.reports.mine
      .use(authed)
      .handler(({ input, context }) => listReports({ reporterId: context.session.user.id }, input)),

    get: os.reports.get
      .use(authed)
      .handler(({ input, context }) => getReport(input.code, memberViewer(context.session.user))),
    assigned: os.reports.assigned
      .use(authed)
      .handler(({ input, context }) => listReports({ assigneeId: context.session.user.id }, input)),
    region: os.reports.region.use(authed).handler(({ input, context }) => {
      const user = context.session.user;
      if (!isCoordinator(user)) throw new ORPCError("FORBIDDEN");
      return listReports({ scopeCode: user.regionCode ?? null }, input);
    }),
    comment: os.reports.comment
      .use(authed)
      .handler(({ input, context }) => addComment(input.code, input.body, context.session.user)),
    assignCandidates: os.reports.assignCandidates
      .use(authed)
      .handler(({ input, context }) => assignCandidates(input.code, input.q, context.session.user)),
    assign: os.reports.assign
      .use(authed)
      .handler(({ input, context }) =>
        assignVolunteers(input.code, input.userIds, context.session.user),
      ),
    unassign: os.reports.unassign
      .use(authed)
      .handler(({ input, context }) =>
        unassignVolunteer(input.code, input.userId, context.session.user),
      ),
  },

  content: {
    page: os.content.page.handler(({ input }) => publicPage(input.slug)),
    help: os.content.help.handler(() => helpContent()),
  },

  chat: {
    status: os.chat.status.use(authed).handler(({ context }) => {
      const u = context.session.user;
      return chatStatus({ id: u.id, code: u.code, name: u.name, regionCode: u.regionCode ?? null });
    }),
    shareReport: os.chat.shareReport.use(authed).handler(({ input, context }) => {
      const u = context.session.user;
      if (shareLimit(u.id))
        throw new ORPCError("TOO_MANY_REQUESTS", { message: "Terlalu sering. Coba lagi nanti." });
      return shareReport(
        { id: u.id, code: u.code, name: u.name, role: u.role, regionCode: u.regionCode ?? null },
        input,
      );
    }),
    shareTargets: os.chat.shareTargets.use(authed).handler(({ input, context }) => {
      const u = context.session.user;
      return shareTargets(
        { id: u.id, code: u.code, name: u.name, role: u.role, regionCode: u.regionCode ?? null },
        input.code,
      );
    }),
    reportCards: os.chat.reportCards.use(authed).handler(({ input, context }) => {
      const u = context.session.user;
      return reportCards({ id: u.id, role: u.role, regionCode: u.regionCode ?? null }, [
        ...new Set(input.codes),
      ]);
    }),
    session: os.chat.session.use(authed).handler(async ({ context }) => {
      const u = context.session.user;
      if (chatSessionLimit(u.id))
        throw new ORPCError("TOO_MANY_REQUESTS", { message: "Terlalu sering. Coba lagi nanti." });
      try {
        return await chatSession({
          id: u.id,
          code: u.code,
          name: u.name,
          regionCode: u.regionCode ?? null,
        });
      } catch (error) {
        console.error("chat session failed", u.code, error);
        throw new ORPCError("SERVICE_UNAVAILABLE", {
          message: "Server chat tidak bisa dihubungi.",
        });
      }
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
    pushKey: os.notifications.pushKey.use(authed).handler(() => pushKey()),
    subscribe: os.notifications.subscribe
      .use(authed)
      .handler(({ input, context }) => subscribePush(context.session.user.id, input)),
    unsubscribe: os.notifications.unsubscribe
      .use(authed)
      .handler(({ input, context }) => unsubscribePush(context.session.user.id, input.endpoint)),
  },

  admin: {
    users: {
      list: os.admin.users.list
        .use(authed)
        .use(superadmin)
        .handler(({ input }) => listUsers(input)),
      create: os.admin.users.create
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => createUser(input, context.actor)),
      update: os.admin.users.update
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => updateUser(input, context.actor)),
      resetPassword: os.admin.users.resetPassword
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => resetPassword(input, context.actor)),
      resetTwoFactor: os.admin.users.resetTwoFactor
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => resetTwoFactor(input.id, context.actor)),
      remove: os.admin.users.remove
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => removeUser(input.id, context.actor)),
      import: os.admin.users.import
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => importUsers(input, context.actor)),
      regionOptions: os.admin.users.regionOptions
        .use(authed)
        .use(superadmin)
        .handler(() => regionOptions()),
    },
    categories: {
      list: os.admin.categories.list
        .use(authed)
        .use(superadmin)
        .handler(() => listCategories()),
      create: os.admin.categories.create
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => createCategory(input, context.actor)),
      update: os.admin.categories.update
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => updateCategory(input, context.actor)),
      remove: os.admin.categories.remove
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => removeCategory(input.id, context.actor)),
    },
    dashboard: os.admin.dashboard
      .use(authed)
      .use(staff)
      .handler(({ input, context }) =>
        getDashboard(
          context.scopeCode,
          { days: input.days, from: input.from, to: input.to },
          input.regionCode,
          context.seesSensitive,
        ),
      ),
    analysis: os.admin.analysis
      .use(authed)
      .use(staff)
      .handler(({ input, context }) =>
        getAnalysis({ scopeCode: context.scopeCode, seesSensitive: context.seesSensitive }, input),
      ),
    performance: os.admin.performance
      .use(authed)
      .use(staff)
      .handler(({ input, context }) => regionPerformance(context.scopeCode, input)),
    audit: os.admin.audit
      .use(authed)
      .use(superadmin)
      .handler(({ input }) => listAudit(input)),
    earlyWarning: os.admin.earlyWarning
      .use(authed)
      .use(staff)
      .handler(({ context }) => earlyWarning(context.scopeCode)),
    queue: os.admin.queue
      .use(authed)
      .use(staff)
      .handler(({ context }) => {
        // The queue is for those who decide; pemantau read the full list instead.
        if (context.session.user.role === "viewer") throw new ORPCError("FORBIDDEN");
        return reviewQueue({ scopeCode: context.scopeCode, seesSensitive: context.seesSensitive });
      }),
    alerts: {
      list: os.admin.alerts.list
        .use(authed)
        .use(staff)
        .handler(({ context }) => listAlerts(context.scopeCode)),
      create: os.admin.alerts.create
        .use(authed)
        .use(staff)
        .handler(({ input, context }) => {
          // Viewers (pemantau) read; admins and superadmins warn.
          if (context.session.user.role === "viewer") throw new ORPCError("FORBIDDEN");
          return createAlert({ id: context.session.user.id, scope: context.scopeCode }, input);
        }),
      end: os.admin.alerts.end
        .use(authed)
        .use(staff)
        .handler(({ input, context }) => {
          if (context.session.user.role === "viewer") throw new ORPCError("FORBIDDEN");
          return endAlert({ id: context.session.user.id, scope: context.scopeCode }, input.id);
        }),
    },
    releases: {
      list: os.admin.releases.list
        .use(authed)
        .use(staff)
        .handler(({ context }) => listReleases(context.session.user.role === "superadmin")),
      save: os.admin.releases.save
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveRelease(input, context.actor)),
      delete: os.admin.releases.delete
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => deleteRelease(input.id, context.actor)),
    },
    chat: {
      rooms: os.admin.chat.rooms
        .use(authed)
        .use(superadmin)
        .handler(() => chatRooms()),
      members: os.admin.chat.members
        .use(authed)
        .use(superadmin)
        .handler(({ input }) => chatRoomMembers(input.roomId)),
    },
    settings: {
      get: os.admin.settings.get
        .use(authed)
        .use(superadmin)
        .handler(() => getSettings()),
      saveUrgentEmails: os.admin.settings.saveUrgentEmails
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveUrgentEmails(input.emails, context.actor)),
      rules: os.admin.settings.rules
        .use(authed)
        .use(staff)
        .handler(() => loadRules(db)),
      saveRules: os.admin.settings.saveRules
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveRules(input, context.actor)),
      ai: os.admin.settings.ai
        .use(authed)
        .use(superadmin)
        .handler(() => getAiSettings()),
      saveAi: os.admin.settings.saveAi
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveAi(input, context.actor)),
      revealAiKey: os.admin.settings.revealAiKey
        .use(authed)
        .use(superadmin)
        .handler(({ context }) => revealAiKey(context.actor)),
      testAi: os.admin.settings.testAi
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => testAi(input.apiKey, context.actor)),
      geocode: os.admin.settings.geocode
        .use(authed)
        .use(superadmin)
        .handler(() => getGeocodeSettings()),
      saveGeocode: os.admin.settings.saveGeocode
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveGeocode(input, context.actor)),
      revealGeocodeKey: os.admin.settings.revealGeocodeKey
        .use(authed)
        .use(superadmin)
        .handler(({ context }) => revealGeocodeKey(context.actor)),
      testGeocode: os.admin.settings.testGeocode
        .use(authed)
        .use(superadmin)
        .handler(({ input }) => testGeocode(input.apiKey)),
      mail: os.admin.settings.mail
        .use(authed)
        .use(superadmin)
        .handler(() => getMailSettings()),
      saveMail: os.admin.settings.saveMail
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveMail(input, context.actor)),
      testMail: os.admin.settings.testMail
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => testMail(input, context.actor)),
      google: os.admin.settings.google
        .use(authed)
        .use(superadmin)
        .handler(() => getGoogleSettings()),
      saveGoogle: os.admin.settings.saveGoogle
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveGoogle(input, context.actor)),
      testGoogle: os.admin.settings.testGoogle
        .use(authed)
        .use(superadmin)
        .handler(({ context }) => testGoogle(context.actor)),
      turnstile: os.admin.settings.turnstile
        .use(authed)
        .use(superadmin)
        .handler(() => getTurnstile()),
      saveTurnstile: os.admin.settings.saveTurnstile
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveTurnstile(input, context.actor)),
      testTurnstile: os.admin.settings.testTurnstile
        .use(authed)
        .use(superadmin)
        .handler(() => testTurnstile()),
      sentry: os.admin.settings.sentry
        .use(authed)
        .use(superadmin)
        .handler(() => getSentry()),
      saveSentry: os.admin.settings.saveSentry
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveSentry(input, context.actor)),
      testSentry: os.admin.settings.testSentry
        .use(authed)
        .use(superadmin)
        .handler(() => testSentry()),
      chat: os.admin.settings.chat
        .use(authed)
        .use(superadmin)
        .handler(() => getChatSettings()),
      saveChat: os.admin.settings.saveChat
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveChat(input, context.actor)),
      testChat: os.admin.settings.testChat
        .use(authed)
        .use(superadmin)
        .handler(() => testChat()),
      revealChatHashKey: os.admin.settings.revealChatHashKey
        .use(authed)
        .use(superadmin)
        .handler(({ context }) => revealChatHashKey(context.actor)),
      createChatRooms: os.admin.settings.createChatRooms
        .use(authed)
        .use(superadmin)
        .handler(({ context }) => createChatRooms(context.actor)),
      chatHandover: os.admin.settings.chatHandover
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => chatHandover(input, context.actor)),
      runAi: os.admin.settings.runAi
        .use(authed)
        .use(superadmin)
        .handler(({ context }) => runAi(context.actor)),
      aiUsage: os.admin.settings.aiUsage
        .use(authed)
        .use(superadmin)
        .handler(({ input }) => aiUsageReport(input.page, input.pageSize)),
    },
    content: {
      pages: os.admin.content.pages
        .use(authed)
        .use(superadmin)
        .handler(() => allPages()),
      savePage: os.admin.content.savePage
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => savePage(input, context.actor)),
      deletePage: os.admin.content.deletePage
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => deletePage(input.slug, context.actor)),
      saveFaq: os.admin.content.saveFaq
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveFaq(input, context.actor)),
    },
    members: {
      list: os.admin.members.list
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          listMembers(context.scopeCode, input, context.seesSensitive),
        ),
      get: os.admin.members.get
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          getMember(context.scopeCode, input.code, context.seesSensitive),
        ),
    },
    issues: {
      list: os.admin.issues.list
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          listIssues({ scopeCode: context.scopeCode, seesSensitive: context.seesSensitive }, input),
        ),
      reports: os.admin.issues.reports
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          issueReports(
            { scopeCode: context.scopeCode, seesSensitive: context.seesSensitive },
            input,
          ),
        ),
    },
    agencies: {
      list: os.admin.agencies.list
        .use(authed)
        .use(staff)
        .handler(({ context }) =>
          listAgencies(context.scopeCode, context.session.user.role === "superadmin"),
        ),
      save: os.admin.agencies.save
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => saveAgency(input, context.actor)),
      remove: os.admin.agencies.remove
        .use(authed)
        .use(superadmin)
        .handler(({ input, context }) => removeAgency(input.id, context.actor)),
      briefs: os.admin.agencies.briefs
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          listAgencyBriefs(context.scopeCode, context.session.user.role === "superadmin", input),
        ),
    },
    aiSummaries: os.admin.aiSummaries
      .use(authed)
      .use(staff)
      .handler(({ input, context }) => listAiSummaries(context.scopeCode, input)),
    mapPoints: os.admin.mapPoints
      .use(authed)
      .use(staff)
      .handler(({ input, context }) => getMapPoints(context.scopeCode, input)),
    reports: {
      list: os.admin.reports.list
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          listReports(
            { scopeCode: context.scopeCode, seesSensitive: context.seesSensitive },
            {
              ...input,
              reviewer: input.reviewer === "me" ? context.session.user.id : input.reviewer,
            },
          ),
        ),
      similarGroups: os.admin.reports.similarGroups
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          similarGroups(
            { scopeCode: context.scopeCode, seesSensitive: context.seesSensitive },
            {
              ...input,
              reviewer: input.reviewer === "me" ? context.session.user.id : input.reviewer,
            },
          ),
        ),
      reporters: os.admin.reports.reporters
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          searchReporters({ scopeCode: context.scopeCode }, input.q),
        ),
      reviewers: os.admin.reports.reviewers
        .use(authed)
        .use(staff)
        .handler(({ context }) => listReviewers({ scopeCode: context.scopeCode })),
      get: os.admin.reports.get
        .use(authed)
        .use(staff)
        .handler(({ input, context }) => getReport(input.code, context.session.user)),
      reporterRecord: os.admin.reports.reporterRecord
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          reporterRecord(
            input.code,
            { scopeCode: context.scopeCode, seesSensitive: context.seesSensitive },
            context.session.user.role,
          ),
        ),
      similar: os.admin.reports.similar
        .use(authed)
        .use(staff)
        .handler(({ input, context }) =>
          similarReports(input.code, {
            scopeCode: context.scopeCode,
            seesSensitive: context.seesSensitive,
          }),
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
