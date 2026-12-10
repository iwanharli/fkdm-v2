// API contract: input/output of every procedure. The API implements it;
// web and mobile call it without importing any server code.

import { oc } from "@orpc/contract";
import { z } from "zod";
import { agency, agencyBriefsInput, agencyBriefsList, agencyInput } from "./agency.ts";
import { aiSettingsInput, aiSettingsView, aiUsageReport, weeklyAnalysis } from "./ai.ts";
import { biodata, biodataInput } from "./biodata.ts";
import {
  chatHandoverInput,
  chatSettingsInput,
  chatSettingsView,
  chatTestOutput,
} from "./chat-settings.ts";
import { contentPage, faqList, pageInput, release, releaseInput } from "./content.ts";
import {
  genders,
  locationQualities,
  reportEventTypes,
  reportStatuses,
  reportUrgencies,
  userRoles,
  userStatuses,
} from "./enums.ts";
import { distanceMeters } from "./geo.ts";
import { geocodeSettingsInput, geocodeSettingsView } from "./geocode.ts";
import { googleSettingsInput, googleSettingsView, googleTestOutput } from "./google-settings.ts";
import { issueReport, issueReportsInput, issuesList, issuesListInput } from "./issues.ts";
import { mailSettingsInput, mailSettingsView, mailTestInput } from "./mail-settings.ts";
import {
  avatarPresetIds,
  categoryRow,
  createCategoryInput,
  createUserInput,
  emailChangeInput,
  importUsersInput,
  importUsersResult,
  notificationPrefs,
  pendingEmailChange,
  profile,
  profileActivity,
  profileInput,
  profilePerformance,
  profileReports,
  profileSecurity,
  resetPasswordInput,
  updateCategoryInput,
  updateUserInput,
  usersList,
  usersListInput,
} from "./management.ts";
import { reviewRules } from "./rules.ts";
import {
  sentrySettingsInput,
  sentrySettingsView,
  turnstileSettingsInput,
  turnstileSettingsView,
} from "./security-settings.ts";

export const currentUser = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  email: z.email(),
  role: z.enum(userRoles),
  regionCode: z.string().nullable(),
  /** Pelapor only: required biodata still missing (labels); empty = may file reports. */
  biodataMissing: z.array(z.string()),
  /** Profile photo (API path) or null. */
  image: z.string().nullable(),
});

export const category = z.object({
  id: z.uuid(),
  code: z.string(),
  parentId: z.uuid().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  color: z.string().nullable(),
});

export const region = z.object({ code: z.string(), name: z.string(), level: z.number().int() });

export type CurrentUser = z.infer<typeof currentUser>;

/** Pelapor home: their own numbers, what needs them, and aggregate figures of their area. */
export const memberDashboard = z.object({
  regionName: z.string().nullable(),
  counts: z.object({
    thisMonth: z.number(),
    submitted: z.number(),
    accepted: z.number(),
    rejected: z.number(),
    urgent: z.number(),
    total: z.number(),
  }),
  recent: z.array(
    z.object({
      code: z.string(),
      title: z.string(),
      status: z.enum(reportStatuses),
      urgency: z.enum(reportUrgencies),
      createdAt: z.date(),
      categoryName: z.string().nullable(),
    }),
  ),
  /** Own reports per month, oldest first (last 6 months). */
  monthly: z.array(z.object({ month: z.string(), count: z.number() })),
  /** Share of decided reports that were accepted, 0-100; null before any decision. */
  acceptedRate: z.number().nullable(),
  /** Warnings from officers for the reporter's area that are still in force. */
  alerts: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      body: z.string(),
      regionName: z.string().nullable(),
      endsAt: z.date(),
    }),
  ),
  /** What officers did with the reporter's accepted reports, newest first (their notes). */
  followUps: z.array(
    z.object({ code: z.string(), title: z.string(), note: z.string(), at: z.date() }),
  ),
  area: z.object({
    name: z.string().nullable(),
    week: z.number(),
    lastWeek: z.number(),
    topCategories: z.array(z.object({ name: z.string(), count: z.number() })),
    summary: z
      .object({ regionName: z.string(), weekStart: z.string(), text: z.string() })
      .nullable(),
  }),
});
export type MemberDashboard = z.infer<typeof memberDashboard>;
export type Category = z.infer<typeof category>;
export type Region = z.infer<typeof region>;

/** Kemendagri region code: '31', '31.71', '31.71.01' or '31.71.01.1001'. */
export const regionCode = z
  .string()
  .regex(/^\d{2}(\.\d{2}){0,2}(\.\d{4})?$/, "Kode wilayah tidak valid");

export const ATTACHMENT_MAX_FILES = 5;
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

/** The incident point must be within this distance of the volunteer's own GPS position. */
export const MAX_INCIDENT_DISTANCE_M = 300;
/** GPS fixes less precise than this cannot vouch for the distance rule (Wi-Fi/IP location on laptops). */
export const MAX_GPS_ACCURACY_M = 100;
/** The volunteer's position must be this recent when the report is sent. */
export const MAX_GPS_AGE_MS = 5 * 60_000;
/**
 * A report sent without signal waits on the phone and goes out when the signal returns: the GPS
 * age then counts to when the reporter pressed Kirim, for at most this long.
 */
export const MAX_QUEUE_AGE_MS = 24 * 60 * 60_000;

const latLng = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

/** Report fields without cross-field rules, so forms can omit or extend them. */
export const reportFields = z.object({
  categoryId: z.uuid("Pilih kategori laporan"),
  customCategory: z.string().trim().max(120).optional(),
  title: z
    .string()
    .trim()
    .min(5, "Judul minimal 5 karakter")
    .max(150, "Judul maksimal 150 karakter"),
  description: z
    .string()
    .trim()
    .min(20, "Uraikan kejadian minimal 20 karakter")
    .max(5000, "Uraian maksimal 5000 karakter"),
  occurredAt: z
    .date("Isi waktu kejadian")
    // Small allowance for clock differences between phone and server.
    .refine(
      (d) => d.getTime() <= Date.now() + 5 * 60_000,
      "Waktu kejadian tidak boleh di masa depan",
    ),
  locationText: z
    .string()
    .trim()
    .min(3, "Tuliskan lokasi kejadian")
    .max(300, "Lokasi maksimal 300 karakter"),
  /** Incident point; the server derives the region (kelurahan) from it. */
  location: latLng.nullable().refine((v) => v !== null, "Tentukan titik kejadian di peta"),
  /** The volunteer's device GPS position when reporting. */
  reporterLocation: latLng
    .extend({ accuracy: z.number().min(0), capturedAt: z.date() })
    .nullable()
    .refine((v) => v !== null, "Aktifkan lokasi perangkat Anda"),
  suggestedAction: z.string().trim().max(1000).optional(),
  stakeholder: z.string().trim().max(200).optional(),
  urgency: z.enum(reportUrgencies),
  /** Reporter asks to stay unknown: only superadmins and province admins see who sent it. */
  sensitive: z.boolean().default(false),
  attachments: z
    .array(
      z
        .file()
        .max(ATTACHMENT_MAX_BYTES, "Ukuran file maksimal 10 MB")
        .mime([...ATTACHMENT_TYPES], "Hanya foto (JPG, PNG, WebP) atau PDF"),
    )
    .max(ATTACHMENT_MAX_FILES, `Maksimal ${ATTACHMENT_MAX_FILES} lampiran`),
  /** Same key on a resend: the server returns the report it already saved instead of a copy. */
  submissionKey: z.uuid().optional(),
  /** When Kirim was pressed, for a report that waited for signal (see MAX_QUEUE_AGE_MS). */
  sentAt: z
    .date()
    .refine((d) => d.getTime() <= Date.now() + 5 * 60_000, "Waktu kirim tidak valid")
    .refine(
      (d) => Date.now() - d.getTime() <= MAX_QUEUE_AGE_MS,
      "Laporan tertunda lebih dari 24 jam. Buka lagi, perbarui lokasi, lalu kirim.",
    )
    .optional(),
});

type LocationFields = Pick<z.infer<typeof reportFields>, "location" | "reporterLocation"> & {
  sentAt?: Date;
};

/**
 * Whether a report needs the reporter on the spot, decided by its root category: incident
 * reports (Laporan Kejadian) do; early information (Informasi Awal) does not, since it is often
 * heard elsewhere (a planned demonstration, tension between groups) and asking for a 300 m walk
 * would keep it from being reported, or send the reporter towards danger.
 */
export const needsOnSite = (rootCategoryCode: string | null | undefined) =>
  rootCategoryCode !== "IA";

/**
 * GPS problems of a report. Always: the reporter's own position, recent. On the spot only:
 * a precise fix and the incident within MAX_INCIDENT_DISTANCE_M of it.
 */
export function locationIssues(
  value: LocationFields,
  onSite: boolean,
): { path: "location" | "reporterLocation"; message: string }[] {
  const { location, reporterLocation: me } = value;
  if (!location || !me) return [];
  const out: ReturnType<typeof locationIssues> = [];
  if (onSite && me.accuracy > MAX_GPS_ACCURACY_M)
    out.push({
      path: "reporterLocation",
      message: `Akurasi GPS ${Math.round(me.accuracy)} m terlalu rendah (maks. ${MAX_GPS_ACCURACY_M} m). Aktifkan GPS atau pindah ke tempat terbuka, lalu perbarui lokasi.`,
    });
  // A queued report counts to when it was sent from the phone, not to when the signal came back.
  const at = value.sentAt?.getTime() ?? Date.now();
  if (at - me.capturedAt.getTime() > MAX_GPS_AGE_MS)
    out.push({
      path: "reporterLocation",
      message: `Posisi Anda sudah lebih dari ${MAX_GPS_AGE_MS / 60_000} menit. Perbarui lokasi Anda.`,
    });
  // Small allowance for rounding between the browser and the server.
  if (onSite && distanceMeters(me, location) > MAX_INCIDENT_DISTANCE_M + 0.5)
    out.push({
      path: "location",
      message: `Titik kejadian maksimal ${MAX_INCIDENT_DISTANCE_M} m dari posisi Anda.`,
    });
  return out;
}

/** The same rules as a zod refinement (the form passes the kind it knows from the category). */
export function checkReportLocation(value: LocationFields, ctx: z.RefinementCtx, onSite = true) {
  for (const issue of locationIssues(value, onSite))
    ctx.addIssue({ code: "custom", path: [issue.path], message: issue.message });
}

// The API only knows the kind once it has looked the category up: the schema checks what holds
// for every report, createReport adds the on-the-spot rules for incident reports.
export const createReportInput = reportFields.superRefine((v, ctx) =>
  checkReportLocation(v, ctx, false),
);

export type CreateReportInput = z.infer<typeof createReportInput>;

export const reportSummary = z.object({
  code: z.string(),
  title: z.string(),
  status: z.enum(reportStatuses),
  urgency: z.enum(reportUrgencies),
  occurredAt: z.date(),
  createdAt: z.date(),
  categoryName: z.string().nullable(),
  regionName: z.string(),
  reporterName: z.string(),
});

/** Dashboard period in days; null = all time. */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berformat YYYY-MM-DD");

export const dashboardInput = z.object({
  days: z.number().int().min(1).max(3660).nullable(),
  /** Custom range of report dates (WIB), inclusive; used instead of `days`. */
  from: isoDate.optional(),
  to: isoDate.optional(),
  /** Narrows the dashboard to a region inside the staff member's own scope. */
  regionCode: regionCode.optional(),
});

const dashboardTotals = z.object({
  total: z.number(),
  submitted: z.number(),
  accepted: z.number(),
  rejected: z.number(),
  urgentPending: z.number(),
});

export const dashboard = z.object({
  /** Region the signed-in staff member may see; null code = all of Jakarta. */
  scope: z.object({ code: z.string().nullable(), name: z.string() }),
  totals: dashboardTotals,
  /** The same counts for the equally long period just before; null when the period is all time. */
  previous: dashboardTotals.nullable(),
  /** Reports received and, of those, accepted per bucket; zero-filled, oldest first. */
  trend: z.object({
    bucket: z.enum(["day", "week", "month"]),
    points: z.array(z.object({ start: z.string(), count: z.number(), accepted: z.number() })),
  }),
  byField: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      color: z.string().nullable(),
      count: z.number(),
    }),
  ),
  latest: z.array(reportSummary),
  /** Latest report history entries in scope and period, newest first. */
  activity: z.array(
    z.object({
      id: z.uuid(),
      type: z.enum(reportEventTypes),
      toStatus: z.enum(reportStatuses).nullable(),
      reportCode: z.string(),
      reportTitle: z.string(),
      actorName: z.string().nullable(),
      createdAt: z.date(),
    }),
  ),
});

/** Columns the staff report list can be sorted by. */
export const reportSortFields = [
  "createdAt",
  "title",
  "region",
  "reporter",
  "status",
  "urgency",
] as const;

export const reportsListInput = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(reportStatuses).optional(),
  urgency: z.enum(reportUrgencies).optional(),
  /** A category or any of its ancestors (e.g. a whole field). */
  categoryId: z.uuid().optional(),
  /** A region and everything inside it. */
  regionCode: regionCode.optional(),
  days: z.number().int().min(1).max(3660).nullable().default(null),
  /** Custom range of report dates (WIB), inclusive; used instead of `days`. */
  from: isoDate.optional(),
  to: isoDate.optional(),
  /** Which date the period applies to: when the report came in, or when the incident happened. */
  dateField: z.enum(["created", "occurred"]).default("created"),
  /** Only reports still waiting for review after this many days. */
  waitingDays: z.number().int().min(1).max(365).optional(),
  /** Reviewed by the signed-in staff member ("me") or by a given staff member. */
  reviewer: z.union([z.literal("me"), z.uuid()]).optional(),
  /** With or without attached photos/files. */
  attachments: z.enum(["with", "without"]).optional(),
  /** Reports sent by one volunteer. */
  reporterId: z.uuid().optional(),
  sort: z.enum(reportSortFields).default("createdAt"),
  desc: z.boolean().default(true),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(5).max(50).default(20),
});

/** Shown instead of the reporter of a sensitive report to those who may not know. */
export const HIDDEN_REPORTER = "Dirahasiakan";

export const reportListItem = reportSummary.extend({
  /** Null when the reporter is hidden (sensitive report). */
  reporterId: z.uuid().nullable(),
  /** The reporter's photo or system avatar (users.image); null when none or hidden. */
  reporterImage: z.string().nullable(),
  sensitive: z.boolean(),
  attachments: z.number(),
  /** District and city the report's village belongs to (null when the region is above them). */
  districtName: z.string().nullable(),
  cityName: z.string().nullable(),
  /** Code of the category's field (bidang), or its root, for picking an icon. */
  categoryField: z.string().nullable(),
  /** The category's colour, inherited from its parent when unset. */
  categoryColor: z.string().nullable(),
  /** First photo (attachment id), for a cover image on report cards. */
  coverId: z.uuid().nullable(),
  /** Start of the description, for card previews. */
  excerpt: z.string(),
  comments: z.number(),
});

export const reportsList = z.object({
  items: z.array(reportListItem),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  /** Counts per status with every other filter applied, for the status chips. */
  statusCounts: z.object({
    submitted: z.number(),
    accepted: z.number(),
    rejected: z.number(),
    /** High-urgency reports under the other filters and the chosen status (ignores the urgency filter). */
    urgent: z.number(),
  }),
});

/** A report in a group of similar reports (admin list). */
export const similarGroupReport = z.object({
  code: z.string(),
  title: z.string(),
  status: z.enum(reportStatuses),
  urgency: z.enum(reportUrgencies),
  createdAt: z.date(),
  regionName: z.string(),
  categoryName: z.string().nullable(),
  reporterName: z.string(),
  attachments: z.number(),
});

export const reportDetail = z.object({
  code: z.string(),
  /** Sensitive report; `reporter` then shows HIDDEN_REPORTER to those who may not know. */
  sensitive: z.boolean(),
  legacyCode: z.string().nullable(),
  title: z.string(),
  description: z.string(),
  status: z.enum(reportStatuses),
  urgency: z.enum(reportUrgencies),
  occurredAt: z.date(),
  createdAt: z.date(),
  locationText: z.string(),
  location: latLng.nullable(),
  /** v1 reports only: how trustworthy the point is; null = checked when filed. */
  locationQuality: z.enum(locationQualities).nullable(),
  reporterLocation: latLng
    .extend({ accuracy: z.number().nullable(), capturedAt: z.date().nullable() })
    .nullable(),
  /** Distance between the incident point and the reporter's GPS position, metres. */
  distanceM: z.number().nullable(),
  suggestedAction: z.string().nullable(),
  stakeholder: z.string().nullable(),
  customCategory: z.string().nullable(),
  /** Root first, e.g. Informasi Awal › Sosial › Ketertiban Komunal. */
  categoryPath: z.array(
    z.object({ code: z.string(), name: z.string(), color: z.string().nullable() }),
  ),
  /** City first, down to the report's region. */
  regionPath: z.array(region),
  reporter: z.object({
    name: z.string(),
    code: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    /** Photo or system avatar; null when none or hidden. */
    image: z.string().nullable(),
  }),
  reviewer: z.object({ name: z.string(), reviewedAt: z.date().nullable() }).nullable(),
  attachments: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      mimeType: z.string(),
      sizeBytes: z.number(),
      /** Watermarked display version for photos; the file itself for documents. */
      url: z.string(),
      /** Officers only: what the photo's EXIF says (null when it has none). */
      exif: z
        .object({
          takenAt: z.date().nullable(),
          camera: z.string().nullable(),
          location: latLng.nullable(),
        })
        .nullable()
        .optional(),
      /** Admins and superadmins only: the untouched upload, EXIF included. */
      originalUrl: z.string().optional(),
    }),
  ),
  events: z.array(
    z.object({
      id: z.uuid(),
      type: z.enum(reportEventTypes),
      fromStatus: z.enum(reportStatuses).nullable(),
      toStatus: z.enum(reportStatuses).nullable(),
      body: z.string().nullable(),
      actorName: z.string().nullable(),
      /** Photo or system avatar and role of the actor; null when hidden or shown as "Petugas". */
      actorImage: z.string().nullable(),
      actorRole: z.string().nullable(),
      createdAt: z.date(),
    }),
  ),
  /** False for viewers, who may read but not review. */
  canReview: z.boolean(),
  /** Volunteers tagged to follow the report up (v1 "petugas wilayah terkait"). */
  assignees: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      code: z.string(),
      regionName: z.string().nullable(),
      assignedAt: z.date(),
    }),
  ),
  /** What the signed-in user may do here. */
  canComment: z.boolean(),
  canAssign: z.boolean(),
  /** The signed-in user is one of the assignees. */
  isAssignee: z.boolean(),
});

export const commentInput = z.object({
  code: z.string(),
  body: z
    .string()
    .trim()
    .min(2, "Komentar minimal 2 karakter")
    .max(2000, "Komentar maksimal 2000 karakter"),
});

export const assignCandidate = z.object({
  id: z.uuid(),
  name: z.string(),
  code: z.string(),
  regionName: z.string().nullable(),
  /** Lives in the report's own village. */
  sameVillage: z.boolean(),
});
export type AssignCandidate = z.infer<typeof assignCandidate>;

export const reviewReportInput = z
  .object({
    code: z.string(),
    decision: z.enum(["accepted", "rejected"]),
    note: z.string().trim().max(1000, "Catatan maksimal 1000 karakter").default(""),
  })
  // The note is what the reporter learns about their report: a reason when rejected, and when
  // accepted what is being done with it (forwarded to whom), so reporting feels worthwhile.
  .refine((v) => v.decision === "accepted" || v.note.length >= 5, {
    path: ["note"],
    message: "Tuliskan alasan penolakan (minimal 5 karakter)",
  })
  .refine((v) => v.decision === "rejected" || v.note.length >= 10, {
    path: ["note"],
    message: "Tuliskan tindak lanjutnya, mis. diteruskan ke instansi mana (minimal 10 karakter)",
  });

/** GeoJSON geometry as produced by PostGIS ST_AsGeoJSON. */
export const geometry = z.object({ type: z.string(), coordinates: z.array(z.any()) });

export const regionShape = region.extend({ geometry });

export const mapPointsInput = reportsListInput.pick({
  status: true,
  urgency: true,
  categoryId: true,
  regionCode: true,
  days: true,
  from: true,
  to: true,
});

export const mapPoint = z.object({
  code: z.string(),
  title: z.string(),
  status: z.enum(reportStatuses),
  urgency: z.enum(reportUrgencies),
  lat: z.number(),
  lng: z.number(),
  /** Colour of the report's category field (bidang/seksi). */
  color: z.string().nullable(),
});

export const analysisInput = z.object({
  days: z.number().int().min(1).max(3660).nullable(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  regionCode: regionCode.optional(),
  granularity: z.enum(["day", "week", "month", "year"]).default("day"),
  /** Narrow the whole analysis to one issue: a category (or field) and everything under it. */
  categoryId: z.uuid().optional(),
  status: z.enum(reportStatuses).optional(),
  urgency: z.enum(reportUrgencies).optional(),
});

const named = z.object({ code: z.string(), name: z.string(), count: z.number() });

/** A week's summary of the reports in one scope, written by the worker (apps/worker/src/ai). */
export const weeklySummary = z.object({
  weekStart: z.string(),
  weekEnd: z.string(),
  summary: z.string(),
  /** "template" when written without AI (no API key or the AI call failed). */
  provider: z.string(),
  generatedAt: z.date().nullable(),
  /** Headline numbers the summary was written from. */
  facts: z
    .object({
      total: z.number(),
      previousTotal: z.number(),
      changePercent: z.number().nullable(),
      urgent: z.number(),
      accepted: z.number(),
      rejected: z.number(),
      topCategories: z.array(z.object({ name: z.string(), count: z.number() })),
      topRegions: z.array(z.object({ name: z.string(), count: z.number() })),
      keywords: z.array(z.string()),
    })
    .nullable(),
  /** The full analysis when an AI wrote it (null for template summaries and older weeks). */
  analysis: weeklyAnalysis.nullable().default(null),
});
export type WeeklySummary = z.infer<typeof weeklySummary>;

export const analysis = z.object({
  scope: z.object({ code: z.string().nullable(), name: z.string() }),
  total: z.number(),
  trend: z.object({
    bucket: z.enum(["day", "week", "month", "year"]),
    points: z.array(z.object({ start: z.string(), count: z.number() })),
  }),
  status: z.object({ submitted: z.number(), accepted: z.number(), rejected: z.number() }),
  urgency: z.object({ normal: z.number(), high: z.number() }),
  /** Top-level category (Informasi Awal, Laporan Kejadian, retired v1 roots). */
  reportType: z.array(named),
  /** Reporter gender from member profiles; unknown when not filled in. */
  gender: z.object({ male: z.number(), female: z.number(), unknown: z.number() }),
  subCategories: z.array(named.extend({ color: z.string().nullable() })),
  /** Headline numbers beyond the status split. */
  kpis: z.object({
    /** Distinct pelapor with a report in the period. */
    reporters: z.number(),
    /** Of them, those whose first report ever falls in the period. */
    newReporters: z.number(),
    /** Median hours from report to decision, for decided reports. */
    medianHours: z.number().nullable(),
  }),
  /** The same numbers for the equally long period just before; null for "all time". */
  previous: z
    .object({
      total: z.number(),
      accepted: z.number(),
      rejected: z.number(),
      high: z.number(),
      reporters: z.number(),
      medianHours: z.number().nullable(),
    })
    .nullable(),
  /** Incidents by weekday (1 = Monday) and hour (0-23) of when they happened, WIB. */
  rhythm: z.array(z.object({ dow: z.number(), hour: z.number(), count: z.number() })),
  /** Per field (bidang): volume, change, outcome and review speed. */
  fields: z.array(
    named.extend({
      color: z.string().nullable(),
      previous: z.number().nullable(),
      accepted: z.number(),
      rejected: z.number(),
      high: z.number(),
      medianHours: z.number().nullable(),
    }),
  ),
  /** Reports per trend bucket and field, for the per-field trend (missing = 0). */
  fieldTrend: z.array(z.object({ start: z.string(), code: z.string(), count: z.number() })),
  /** Every region one level below the analysed one, with its change. */
  regions: z.object({
    level: z.enum(["kota", "kecamatan", "kelurahan"]),
    rows: z.array(named.extend({ previous: z.number().nullable(), high: z.number() })),
  }),
  /** Reports per region (as in `regions`) and field. */
  matrix: z.array(z.object({ region: z.string(), field: z.string(), count: z.number() })),
  /** Most active pelapor (sensitive reports only counted where the viewer may see who sent them). */
  topReporters: z.array(
    z.object({ code: z.string(), name: z.string(), count: z.number(), accepted: z.number() }),
  ),
  /** Frequent two-word phrases in the reports' text, coloured by their usual category. */
  keywords: z.array(
    z.object({ phrase: z.string(), count: z.number(), color: z.string().nullable() }),
  ),
  /** Latest weekly AI summary for this scope, if the worker has produced one. */
  aiSummary: weeklySummary.nullable(),
});

export const membersListInput = z.object({
  /** Region and period from the top bar, as on the report pages. */
  regionCode: regionCode.optional(),
  days: z.number().int().min(1).max(3660).nullable().default(null),
  from: isoDate.optional(),
  to: isoDate.optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["rank", "name", "reports", "lastReport"]).default("rank"),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(5).max(100).default(20),
});
export type MembersListInput = z.input<typeof membersListInput>;

const memberCounts = z.object({
  reports: z.number(),
  accepted: z.number(),
  rejected: z.number(),
  urgent: z.number(),
});

export const memberRow = memberCounts.extend({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  regionName: z.string().nullable(),
  status: z.enum(userStatuses),
  /** Place by accepted, then all reports, in the period (ties share a place). */
  rank: z.number(),
  lastReportAt: z.date().nullable(),
});
export type MemberRow = z.infer<typeof memberRow>;

export const membersList = z.object({
  items: z.array(memberRow),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  /** Everyone in the list together, for the summary strip. */
  totals: memberCounts.extend({ members: z.number(), active: z.number() }),
});

export const memberDetail = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  status: z.enum(userStatuses),
  gender: z.enum(genders).nullable(),
  regionPath: z.array(region),
  joinedAt: z.date(),
  lastSignInAt: z.date().nullable(),
  /** All time. */
  stats: memberCounts.extend({
    submitted: z.number(),
    tagged: z.number(),
    firstReportAt: z.date().nullable(),
    lastReportAt: z.date().nullable(),
  }),
  /** Place among the volunteers of the caller's scope, all time; null without reports. */
  rank: z.number().nullable(),
  rankOf: z.number(),
  /** Reports per month, last 12 months (WIB), oldest first. */
  monthly: z.array(z.object({ month: z.string(), count: z.number() })),
  fields: z.array(z.object({ name: z.string(), color: z.string().nullable(), count: z.number() })),
});
export type MemberDetail = z.infer<typeof memberDetail>;

export const weeklyLevels = ["normal", "waspada", "siaga", "awas"] as const;

export const aiSummariesInput = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(52).default(12),
  /** Region and period from the top bar; summaries exist per scope, so the nearest one is used. */
  regionCode: regionCode.optional(),
  days: z.number().int().min(1).max(3660).nullable().default(null),
  from: isoDate.optional(),
  to: isoDate.optional(),
  levels: z.array(z.enum(weeklyLevels)).max(4).optional(),
  q: z.string().trim().max(100).optional(),
  urgent: z.boolean().optional(),
  rising: z.boolean().optional(),
  aiOnly: z.boolean().optional(),
});
export type AiSummariesInput = z.input<typeof aiSummariesInput>;

export const aiSummariesList = z.object({
  items: z.array(weeklySummary),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  /** The scope the summaries were written for (may be wider than the chosen region). */
  scope: z.object({ code: z.string().nullable(), name: z.string() }),
  /** Every week of the scope and period, oldest first; `match` = passes the other filters. */
  timeline: z.array(
    z.object({
      weekStart: z.string(),
      weekEnd: z.string(),
      level: z.enum(weeklyLevels).nullable(),
      headline: z.string().nullable(),
      total: z.number().nullable(),
      match: z.boolean(),
    }),
  ),
  /** Over the matching weeks. */
  stats: z.object({
    reports: z.number(),
    alertWeeks: z.number(),
    busiest: z.object({ weekStart: z.string(), weekEnd: z.string(), total: z.number() }).nullable(),
  }),
});

export type Analysis = z.infer<typeof analysis>;
export type RegionShape = z.infer<typeof regionShape>;
export type MapPoint = z.infer<typeof mapPoint>;

export const notification = z.object({
  id: z.uuid(),
  type: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  url: z.string().nullable(),
  readAt: z.date().nullable(),
  createdAt: z.date(),
});

export type Notification = z.infer<typeof notification>;
export type ReportSummary = z.infer<typeof reportSummary>;
export type ReportsListInput = z.input<typeof reportsListInput>;
export type ReportListItem = z.infer<typeof reportListItem>;
export type ReportDetail = z.infer<typeof reportDetail>;
export type Dashboard = z.infer<typeof dashboard>;

/** A warning officers sent to the pelapor of a region. */
export const areaAlert = z.object({
  id: z.uuid(),
  /** Null: all of Jakarta. */
  regionCode: z.string().nullable(),
  regionName: z.string().nullable(),
  title: z.string(),
  body: z.string(),
  createdAt: z.date(),
  endsAt: z.date(),
  createdBy: z.string(),
  active: z.boolean(),
  /** Pelapor it was sent to. */
  recipients: z.number(),
});
export type AreaAlert = z.infer<typeof areaAlert>;

export const areaAlertInput = z.object({
  /** Null: all of Jakarta (only for officers without a region). */
  regionCode: z.string().nullable(),
  title: z
    .string()
    .trim()
    .min(5, "Judul minimal 5 karakter")
    .max(120, "Judul maksimal 120 karakter"),
  body: z
    .string()
    .trim()
    .min(10, "Isi imbauan minimal 10 karakter")
    .max(1000, "Isi maksimal 1000 karakter"),
  /** How long it stays on the pelapor's home page. */
  hours: z.number().int().min(1).max(72),
});

/** Groups of audit actions (by prefix) for filtering the audit log. */
export const auditGroups = {
  akun: ["user.", "auth."],
  profil: ["profile."],
  ekspor: ["export.", "attachment."],
  kategori: ["category."],
  instansi: ["agency."],
  imbauan: ["area_alert."],
  chat: ["chat."],
  sistem: ["settings.", "release."],
} as const;

export const auditListInput = z.object({
  /** Actor name or member ID, or the affected object's id/code. */
  q: z.string().trim().max(100).optional(),
  group: z
    .enum(Object.keys(auditGroups) as [keyof typeof auditGroups, ...(keyof typeof auditGroups)[]])
    .optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(10).max(100).default(25),
});

export const auditEntry = z.object({
  id: z.uuid(),
  action: z.string(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  actorName: z.string().nullable(),
  actorCode: z.string().nullable(),
  meta: z.record(z.string(), z.unknown()).nullable(),
  ip: z.string().nullable(),
  createdAt: z.date(),
});

export const contract = {
  ping: oc
    .input(z.object({ name: z.string().optional() }))
    .output(z.object({ message: z.string(), at: z.iso.datetime() })),

  me: oc.output(currentUser),

  /** Public: the sign-in methods on offer (the login page shows the Google button from this). */
  signInOptions: oc.output(
    z.object({
      google: z.boolean(),
      /** Turnstile site key when the bot check is on (login and forgotten password). */
      turnstileSiteKey: z.string().nullable(),
      /** Sentry project for browser error reports, when set up. */
      sentry: z.object({ dsn: z.string(), environment: z.string() }).nullable(),
    }),
  ),

  /** The signed-in account's own profile. */
  profile: {
    get: oc.output(profile),
    update: oc.input(profileInput).output(z.object({ ok: z.literal(true) })),
    /** Pelapor biodata, required before filing a report. */
    biodata: oc.output(biodata),
    saveBiodata: oc.input(biodataInput).output(z.object({ ok: z.literal(true) })),
    prefs: oc.output(notificationPrefs),
    savePrefs: oc.input(notificationPrefs).output(notificationPrefs),
    /** Staff only: own reviews and the shared queue. */
    performance: oc.output(profilePerformance),
    /** Pelapor: own report counts and rank. */
    reports: oc.output(profileReports),
    activity: oc
      .input(
        z.object({
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(5).max(50).default(20),
        }),
      )
      .output(profileActivity),
    security: oc.output(profileSecurity),
    removeAvatar: oc.output(z.object({ ok: z.literal(true) })),
    /** Use a system avatar instead of a photo (an uploaded photo is deleted). */
    setAvatarPreset: oc
      .input(z.object({ preset: z.enum(avatarPresetIds) }))
      .output(z.object({ image: z.string() })),
    /** Change the sign-in email, confirmed by a link sent to the new address. */
    emailChange: oc.output(pendingEmailChange.nullable()),
    requestEmailChange: oc.input(emailChangeInput).output(pendingEmailChange),
    cancelEmailChange: oc.output(z.object({ ok: z.literal(true) })),
    /** Sends (again) the link that verifies the current email. */
    verifyEmail: oc.output(pendingEmailChange),
  },

  categories: {
    /** Active categories as a flat list; build the tree with parentId. */
    list: oc.output(z.array(category)),
  },

  regions: {
    /** Direct children of a region; parentCode null returns provinces. */
    children: oc.input(z.object({ parentCode: regionCode.nullable() })).output(z.array(region)),
    /** Simplified outlines of a region's children (DKI Jakarta's cities when parentCode is "31"). */
    shapes: oc.input(z.object({ parentCode: regionCode })).output(z.array(regionShape)),
    /** Simplified outline of one region (e.g. "31", DKI Jakarta as a whole); null without a boundary. */
    shape: oc.input(z.object({ code: regionCode })).output(regionShape.nullable()),
    /** Administrative regions containing a point, from city down to village. */
    locate: oc
      .input(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
      .output(
        z.object({
          city: region.nullable(),
          district: region.nullable(),
          village: region.nullable(),
        }),
      ),
    /**
     * Street at a point from the address search (LocationIQ, OpenStreetMap data), e.g.
     * "Jalan Kemang VI No. 5, RW 05". Null when unknown, out of quota or not configured: the
     * form then falls back to the nearest road on the Mapbox map.
     */
    street: oc
      .input(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
      .output(z.object({ text: z.string() }).nullable()),
  },

  reports: {
    create: oc.input(createReportInput).output(z.object({ code: z.string() })),
    /** The signed-in user's own reports. */
    /** Pelapor home page (own figures, latest reports, area aggregates). */
    dashboard: oc.output(memberDashboard),
    /**
     * While writing a report: recent reports of the same kind near the chosen point, so a
     * duplicate can be spotted. No titles or names: other people's reports stay private.
     */
    nearby: oc
      .input(
        z.object({
          categoryId: z.uuid(),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
        }),
      )
      .output(
        z.array(
          z.object({
            categoryName: z.string().nullable(),
            status: z.enum(reportStatuses),
            createdAt: z.date(),
            distanceM: z.number(),
            mine: z.boolean(),
          }),
        ),
      ),
    mine: oc.input(reportsListInput).output(reportsList),
    /**
     * A report the signed-in volunteer may open: their own, one they are tagged on, or (for
     * coordinators) one in their region. Staff names are replaced with "Petugas FKDM".
     */
    get: oc.input(z.object({ code: z.string() })).output(reportDetail),
    /** Reports the signed-in volunteer is tagged on. */
    assigned: oc.input(reportsListInput).output(reportsList),
    /** Coordinators only: reports in their region (v1 "laporan lain"). */
    region: oc.input(reportsListInput).output(reportsList),
    // Following a report up; open to volunteers and staff, rights are checked per report.
    comment: oc.input(commentInput).output(z.object({ ok: z.literal(true) })),
    /** Active volunteers in the report's district who can be tagged, own village first. */
    assignCandidates: oc
      .input(z.object({ code: z.string(), q: z.string().trim().max(100).default("") }))
      .output(z.array(assignCandidate)),
    assign: oc
      .input(z.object({ code: z.string(), userIds: z.array(z.uuid()).min(1).max(20) }))
      .output(z.object({ added: z.number() })),
    unassign: oc
      .input(z.object({ code: z.string(), userId: z.uuid() }))
      .output(z.object({ ok: z.literal(true) })),
  },

  /** Public: static pages and the help page (no sign-in needed). */
  content: {
    page: oc.input(z.object({ slug: z.string().max(60) })).output(contentPage),
    help: oc.output(
      z.object({
        faqs: faqList,
        pages: z.array(z.object({ slug: z.string(), title: z.string() })),
      }),
    ),
  },

  /** Matrix chat (see apps/api/src/matrix). Opening it is a plain link: GET {API}/chat/open. */
  chat: {
    status: oc.output(
      z.object({
        enabled: z.boolean(),
        /** Whether unread counts are known (the API can read the homeserver's database). */
        counts: z.boolean(),
        unread: z.number(),
        rooms: z.array(z.object({ id: z.string(), name: z.string(), unread: z.number() })),
      }),
    ),
    /**
     * A session for the chat panel inside FKDM (null when chat is off): the browser talks to
     * the homeserver with it directly. Account and region rooms are set up first.
     */
    session: oc.output(
      z
        .object({
          baseUrl: z.string(),
          userId: z.string(),
          accessToken: z.string(),
          expiresAt: z.string(),
        })
        .nullable(),
    ),
    /**
     * Shares a report into a region room as the signed-in user, if the rules allow it (own or
     * in-scope report, not sensitive, not rejected for pelapor, room covering its region).
     */
    shareReport: oc
      .input(z.object({ code: z.string().max(40), roomId: z.string().max(255) }))
      .output(z.object({ eventId: z.string() })),
    /** Where a report may be shared (rooms the user is in that cover its region), or why not. */
    shareTargets: oc.input(z.object({ code: z.string().max(40) })).output(
      z.object({
        refusal: z.string().nullable(),
        rooms: z.array(z.object({ id: z.string(), name: z.string(), code: z.string() })),
      }),
    ),
    /** Live cards for reports shared in chat, as far as the viewer may know them. */
    reportCards: oc.input(z.object({ codes: z.array(z.string().max(40)).min(1).max(30) })).output(
      z.array(
        z.discriminatedUnion("state", [
          z.object({ code: z.string(), state: z.literal("unknown") }),
          z.object({
            code: z.string(),
            state: z.literal("ok"),
            title: z.string(),
            status: z.string(),
            category: z.string().nullable(),
            region: z.string(),
            canOpen: z.boolean(),
          }),
        ]),
      ),
    ),
  },

  notifications: {
    list: oc
      .input(
        z.object({
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(5).max(50).default(20),
        }),
      )
      .output(z.object({ items: z.array(notification), total: z.number(), unread: z.number() })),
    unread: oc.output(z.object({ count: z.number() })),
    /** Marks the given notifications as read; no ids marks all of them. */
    markRead: oc
      .input(z.object({ ids: z.array(z.uuid()).max(100).optional() }))
      .output(z.object({ updated: z.number() })),
    /** Browser push: the server's public key (null when push is not set up). */
    pushKey: oc.output(z.object({ publicKey: z.string().nullable() })),
    /** This browser receives the user's notifications as push messages. */
    subscribe: oc
      .input(
        z.object({
          endpoint: z.url().max(1000),
          keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
          userAgent: z.string().max(300).optional(),
        }),
      )
      .output(z.object({ ok: z.literal(true) })),
    unsubscribe: oc
      .input(z.object({ endpoint: z.url().max(1000) }))
      .output(z.object({ ok: z.literal(true) })),
  },

  admin: {
    /** Superadmin only. */
    users: {
      list: oc.input(usersListInput).output(usersList),
      create: oc.input(createUserInput).output(z.object({ id: z.uuid(), code: z.string() })),
      update: oc.input(updateUserInput).output(z.object({ ok: z.literal(true) })),
      resetPassword: oc.input(resetPasswordInput).output(z.object({ ok: z.literal(true) })),
      /** Turns off two-step sign-in for someone who lost their authenticator and backup codes. */
      resetTwoFactor: oc
        .input(z.object({ id: z.uuid() }))
        .output(z.object({ ok: z.literal(true) })),
      /** Soft delete: the user can no longer sign in; their reports stay. */
      remove: oc.input(z.object({ id: z.uuid() })).output(z.object({ ok: z.literal(true) })),
      /** Bulk create from the Excel template; with dryRun only checks the rows. */
      import: oc.input(importUsersInput).output(importUsersResult),
      /** Every DKI Jakarta region with a readable label, for the template's region list. */
      regionOptions: oc.output(z.array(z.object({ code: z.string(), label: z.string() }))),
    },
    /** Superadmin only. */
    categories: {
      list: oc.output(z.array(categoryRow)),
      create: oc.input(createCategoryInput).output(z.object({ id: z.uuid() })),
      update: oc.input(updateCategoryInput).output(z.object({ ok: z.literal(true) })),
      /** Only categories without reports or sub-categories; deactivate the others. */
      remove: oc.input(z.object({ id: z.uuid() })).output(z.object({ ok: z.literal(true) })),
    },
    dashboard: oc.input(dashboardInput).output(dashboard),
    analysis: oc.input(analysisInput).output(analysis),
    /** Release notes: staff read published versions; superadmins also drafts and edit them. */
    /** Fields reported much more than usual in a district this week, strongest first. */
    earlyWarning: oc.output(
      z.object({
        signals: z.array(
          z.object({
            districtCode: z.string(),
            districtName: z.string(),
            cityName: z.string().nullable(),
            fieldId: z.uuid(),
            fieldName: z.string(),
            fieldCode: z.string(),
            fieldColor: z.string().nullable(),
            recent: z.number(),
            weeklyAverage: z.number(),
            level: z.enum(["lonjakan", "naik"]),
          }),
        ),
      }),
    ),
    /** How each region below the chosen one handles its reports in the period. */
    performance: oc.input(dashboardInput).output(
      z.object({
        rows: z.array(
          z.object({
            code: z.string(),
            name: z.string(),
            total: z.number(),
            decided: z.number(),
            onTime: z.number(),
            /** Median hours from report to decision; null before any decision. */
            medianHours: z.number().nullable(),
            waiting: z.number(),
            late: z.number(),
            reporters: z.number(),
          }),
        ),
        /** Whether the rows are cities, districts or villages. */
        level: z.enum(["kota", "kecamatan", "kelurahan"]),
      }),
    ),
    /** Superadmin only: who did what, newest first. */
    audit: oc
      .input(auditListInput)
      .output(z.object({ items: z.array(auditEntry), total: z.number() })),
    /** Admins and superadmins: reports waiting for review in their region, most pressing first. */
    queue: oc.output(
      z.object({
        urgent: z.array(reportListItem),
        normal: z.array(reportListItem),
        counts: z.object({ urgent: z.number(), normal: z.number(), late: z.number() }),
      }),
    ),
    /** Admins and superadmins: warnings to the pelapor of their region. */
    alerts: {
      list: oc.output(z.array(areaAlert)),
      create: oc.input(areaAlertInput).output(z.object({ id: z.uuid(), recipients: z.number() })),
      end: oc.input(z.object({ id: z.uuid() })).output(z.object({ ok: z.literal(true) })),
    },
    releases: {
      list: oc.output(z.array(release)),
      save: oc.input(releaseInput).output(z.object({ id: z.uuid() })),
      delete: oc.input(z.object({ id: z.uuid() })).output(z.object({ ok: z.literal(true) })),
    },
    /** System settings: superadmin only, except `rules`. */
    /** Kelola Chat (superadmin): region rooms on the homeserver and their members. */
    chat: {
      rooms: oc.output(
        z.object({
          rooms: z.array(
            z.object({ id: z.string(), name: z.string(), code: z.string(), members: z.number() }),
          ),
          /** Rooms that are not region rooms (direct chats, test rooms). */
          otherRooms: z.number(),
          /** Active chat accounts on the homeserver; null when it cannot be read. */
          accounts: z.number().nullable(),
          serverName: z.string(),
          clientUrl: z.string(),
        }),
      ),
      members: oc.input(z.object({ roomId: z.string().max(255) })).output(
        z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            role: z.string().nullable(),
            region: z.string().nullable(),
            admin: z.boolean(),
          }),
        ),
      ),
    },
    settings: {
      get: oc.output(z.object({ urgentEmails: z.array(z.string()), faqs: faqList })),
      saveUrgentEmails: oc
        .input(
          z.object({ emails: z.array(z.email("Email tidak valid").trim().toLowerCase()).max(20) }),
        )
        .output(z.object({ ok: z.literal(true) })),
      /** Any staff: review deadlines and early-warning thresholds in force. */
      rules: oc.output(reviewRules),
      saveRules: oc.input(reviewRules).output(z.object({ ok: z.literal(true) })),
      /** Weekly AI analysis configuration (superadmin). */
      ai: oc.output(aiSettingsView),
      saveAi: oc.input(aiSettingsInput).output(aiSettingsView),
      /** The stored API key in full, to copy; recorded in the audit log. */
      revealAiKey: oc.output(z.object({ apiKey: z.string().nullable() })),
      /** A tiny request to the provider with the stored (or given) key. */
      testAi: oc
        .input(z.object({ apiKey: z.string().trim().max(200).optional() }))
        .output(z.object({ ok: z.boolean(), message: z.string() })),
      /** Street names in the report form (LocationIQ key, on/off, today's use). */
      geocode: oc.output(geocodeSettingsView),
      saveGeocode: oc.input(geocodeSettingsInput).output(geocodeSettingsView),
      revealGeocodeKey: oc.output(z.object({ apiKey: z.string().nullable() })),
      testGeocode: oc
        .input(z.object({ apiKey: z.string().trim().max(200).optional() }))
        .output(z.object({ ok: z.boolean(), message: z.string() })),
      /** Outgoing email: SMTP server and sender (password stored encrypted, never returned). */
      mail: oc.output(mailSettingsView),
      saveMail: oc.input(mailSettingsInput).output(mailSettingsView),
      /** Connects to the SMTP server in use and sends a test email to the given address. */
      testMail: oc.input(mailTestInput).output(z.object({ ok: z.boolean(), message: z.string() })),
      /** Matrix chat connection (homeserver, admin token, chat client), jobs and their progress. */
      /** Sign in with Google: the OAuth client (secret stored encrypted, never returned). */
      google: oc.output(googleSettingsView),
      saveGoogle: oc.input(googleSettingsInput).output(googleSettingsView),
      /** Checks the client in use with Google (no sign-in needed). */
      testGoogle: oc.output(googleTestOutput),
      /** Cloudflare Turnstile on sign-in and forgotten password (secret stored encrypted). */
      turnstile: oc.output(turnstileSettingsView),
      saveTurnstile: oc.input(turnstileSettingsInput).output(turnstileSettingsView),
      testTurnstile: oc.output(z.object({ ok: z.boolean(), message: z.string() })),
      /** Sentry error reports (web, API, worker). */
      sentry: oc.output(sentrySettingsView),
      saveSentry: oc.input(sentrySettingsInput).output(sentrySettingsView),
      testSentry: oc.output(z.object({ ok: z.boolean(), message: z.string() })),
      chat: oc.output(chatSettingsView),
      saveChat: oc.input(chatSettingsInput).output(chatSettingsView),
      /** Checks the homeserver, the admin token, the region rooms, the database and the client. */
      testChat: oc.output(chatTestOutput),
      /** The silent-login key, to copy into the chat client's config (logged in the audit). */
      revealChatHashKey: oc.output(z.object({ hashKey: z.string().nullable() })),
      /** Starts creating the missing region rooms in the background; progress in `chat.job`. */
      createChatRooms: oc.output(chatSettingsView),
      /** Gives a new admin account full power in every room, before its token replaces the old one. */
      chatHandover: oc.input(chatHandoverInput).output(chatSettingsView),
      /** Queue the analysis of last week again for every scope. */
      runAi: oc.output(z.object({ ok: z.literal(true) })),
      /** AI calls, costs and the provider balance (reads the balance live). */
      aiUsage: oc
        .input(
          z.object({
            page: z.number().int().min(1).default(1),
            pageSize: z.number().int().min(10).max(100).default(20),
          }),
        )
        .output(aiUsageReport),
    },
    /** Superadmin only: static pages and the FAQ. */
    content: {
      pages: oc.output(z.array(contentPage)),
      savePage: oc.input(pageInput).output(z.object({ slug: z.string() })),
      deletePage: oc
        .input(z.object({ slug: z.string() }))
        .output(z.object({ ok: z.literal(true) })),
      saveFaq: oc.input(faqList).output(z.object({ ok: z.literal(true) })),
    },
    /** Volunteers (pelapor) of the caller's scope ranked by their reports. */
    members: {
      list: oc.input(membersListInput).output(membersList),
      get: oc.input(z.object({ code: z.string() })).output(memberDetail),
    },
    /** Weekly summaries for the caller's own scope, newest first. */
    aiSummaries: oc.input(aiSummariesInput).output(aiSummariesList),
    /** Issues (grouped reports) for the top bar's region and period. */
    issues: {
      list: oc.input(issuesListInput).output(issuesList),
      reports: oc.input(issueReportsInput).output(z.array(issueReport)),
    },
    /** Agencies (instansi) and their weekly briefs; staff see those inside their own region. */
    agencies: {
      list: oc.output(z.array(agency)),
      save: oc.input(agencyInput).output(z.object({ id: z.uuid() })),
      remove: oc.input(z.object({ id: z.uuid() })).output(z.object({ ok: z.literal(true) })),
      briefs: oc.input(agencyBriefsInput).output(agencyBriefsList),
    },
    /** Reports with a GPS point for the distribution map. */
    mapPoints: oc.input(mapPointsInput).output(z.array(mapPoint)),
    reports: {
      list: oc.input(reportsListInput).output(reportsList),
      get: oc.input(z.object({ code: z.string() })).output(reportDetail),
      /**
       * Admins and superadmins: the reporter's other reports (accepted, rejected, waiting,
       * rejected as duplicates). Null for pemantau and when the reporter is hidden (sensitive).
       */
      reporterRecord: oc.input(z.object({ code: z.string() })).output(
        z
          .object({
            memberCode: z.string(),
            total: z.number(),
            accepted: z.number(),
            rejected: z.number(),
            waiting: z.number(),
            duplicates: z.number(),
            urgent: z.number(),
            firstAt: z.date().nullable(),
            level: z.enum(["baru", "baik", "sedang", "perhatian"]),
          })
          .nullable(),
      ),
      /**
       * Groups of reports that are probably the same incident, among the reports matching the
       * list filters (newest 500). The earliest report of a group is its main report.
       */
      similarGroups: oc.input(reportsListInput).output(
        z.object({
          groups: z.array(
            z.object({
              main: similarGroupReport,
              members: z.array(
                similarGroupReport.extend({
                  /** Matched the main report directly (else through another member). */
                  viaMain: z.boolean(),
                  titleSimilarity: z.number(),
                  textSimilarity: z.number(),
                  distanceM: z.number().nullable(),
                  sameReporter: z.boolean(),
                  sameCategory: z.boolean(),
                }),
              ),
            }),
          ),
        }),
      ),
      /**
       * Reports that may be the same incident, within 2 days: the same reporter with the same
       * text (or similar title and text from about the same place), or someone else within
       * 300 m, same category, with similar words.
       */
      similar: oc.input(z.object({ code: z.string() })).output(
        z.array(
          z.object({
            code: z.string(),
            title: z.string(),
            status: z.enum(reportStatuses),
            createdAt: z.date(),
            reporterName: z.string(),
            sameReporter: z.boolean(),
            /** Metres between the two incident points; null without GPS. */
            distanceM: z.number().nullable(),
            /** pg_trgm likeness (0–1) of the titles and of the texts. */
            titleSimilarity: z.number(),
            textSimilarity: z.number(),
            sameCategory: z.boolean(),
          }),
        ),
      ),
      review: oc.input(reviewReportInput).output(z.object({ status: z.enum(reportStatuses) })),
      /** Volunteers with reports in the caller's region whose name or member ID matches `q`. */
      reporters: oc
        .input(z.object({ q: z.string().trim().max(100) }))
        .output(
          z.array(
            z.object({ id: z.uuid(), name: z.string(), code: z.string(), reports: z.number() }),
          ),
        ),
      /** Staff who have reviewed reports in the caller's region, for the "Ditinjau oleh" filter. */
      reviewers: oc.output(z.array(z.object({ id: z.uuid(), name: z.string() }))),
    },
  },
};

export type Contract = typeof contract;
