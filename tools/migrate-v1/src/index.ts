// Copies v1 (Laravel) data into the v2 database. Read-only on v1, idempotent on v2:
// rows are matched by their v1 codes, so the script can run again before cutover.
// Usage: pnpm --filter @fkdm/migrate-v1 start [--dry-run]
import { createDb, schema } from "@fkdm/db";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import postgres from "postgres";
import {
  cleanLine,
  cleanName,
  cleanText,
  cleanTitle,
  fixOccurredAt,
  inJakarta,
  isRetiredAccount,
  isTestReport,
  MERGE_ACCOUNTS,
  mapCustomCategory,
  normalizeEmail,
  normalizePhone,
  placeholderEmail,
  TEST_ACCOUNTS,
  TEST_CATEGORY,
} from "./clean.ts";
import { prepareFile } from "./files.ts";
import {
  blankToNull,
  buildEvents,
  mapGender,
  mapRole,
  mapStatus,
  normalizeNik,
  parseGps,
} from "./map.ts";

const dryRun = process.argv.includes("--dry-run");
const { V1_DATABASE_URL, DATABASE_URL, V1_STORAGE_DIR, STORAGE_DIR } = process.env;
if (!V1_DATABASE_URL || !DATABASE_URL || !V1_STORAGE_DIR || !STORAGE_DIR)
  throw new Error("V1_DATABASE_URL, DATABASE_URL, V1_STORAGE_DIR and STORAGE_DIR must be set");
if (V1_DATABASE_URL === DATABASE_URL)
  throw new Error("V1_DATABASE_URL and DATABASE_URL must differ");

const v1 = postgres(V1_DATABASE_URL, { max: 1 });
const db = createDb(DATABASE_URL);

const warnings: string[] = [];
const warn = (msg: string) => warnings.push(msg);
const counts: Record<string, number> = {};
const count = (key: string, n = 1) => {
  counts[key] = (counts[key] ?? 0) + n;
};

// v1 timestamps have no zone and are Asia/Jakarta local time.
const v1Ts = (col: string) =>
  v1.unsafe(`(${col} AT TIME ZONE 'Asia/Jakarta') AS ${col.split(".").pop()}`);

class DryRunRollback extends Error {}

try {
  await db.transaction(async (tx) => {
    // ---- Regions: v2 seed is the source; every region v1 uses must exist ----
    const v2Regions = new Set(
      (await tx.select({ code: schema.regions.code }).from(schema.regions)).map((r) => r.code),
    );
    const usedRegions = await v1<{ code: string }[]>`
      SELECT region_code AS code FROM t_issue_recorded WHERE region_code <> ''
      UNION SELECT region_code FROM users WHERE region_code IS NOT NULL AND region_code <> ''`;
    const missingRegions = usedRegions.map((r) => r.code).filter((c) => !v2Regions.has(c));
    if (missingRegions.length)
      throw new Error(`Regions missing in v2 (run pnpm db:seed?): ${missingRegions.join(", ")}`);

    // ---- Categories: keep v2 taxonomy; add retired v1 categories as inactive ----
    const categoryId = new Map(
      (
        await tx
          .select({ id: schema.categories.id, code: schema.categories.code })
          .from(schema.categories)
      ).map((c) => [c.code, c.id]),
    );
    const v1Categories = await v1<
      {
        category_code: string;
        parent_code: string | null;
        name: string;
        description: string | null;
        icon: string | null;
        color: string | null;
      }[]
    >`
      SELECT category_code, parent_code, name, description, icon, color FROM t_issue_categories
      ORDER BY parent_code NULLS FIRST, category_code`;
    for (const c of v1Categories) {
      if (categoryId.has(c.category_code)) continue;
      const parentId = c.parent_code ? categoryId.get(c.parent_code) : undefined;
      if (c.parent_code && !parentId)
        warn(`category ${c.category_code}: parent ${c.parent_code} not found, saved as root`);
      const [row] = await tx
        .insert(schema.categories)
        .values({
          code: c.category_code,
          parentId: parentId ?? null,
          name: c.name,
          description: blankToNull(c.description),
          icon: blankToNull(c.icon),
          color: blankToNull(c.color),
          isActive: false,
        })
        .returning({ id: schema.categories.id });
      if (row) categoryId.set(c.category_code, row.id);
      count("categories (retired v1)");
    }

    // ---- Users and their password (credential account) ----
    const userId = new Map<string, string>();
    const v1Users = await v1`
      SELECT user_code, name, email, email_verified_at, password, role, phone, is_active, region_code, picture,
             ${v1Ts("last_active_at")}, ${v1Ts("created_at")}, ${v1Ts("updated_at")}
      FROM users ORDER BY id`;
    for (const u of v1Users) {
      const role = mapRole(u.role);
      if (!role) warn(`user ${u.user_code}: unknown role "${u.role}", saved as member`);
      // No or malformed email: undeliverable placeholder (counts as "no email" in v2, so the
      // pelapor is asked for one before filing a report). They keep signing in with ID Anggota.
      const email = normalizeEmail(u.email);
      if (!email) count("users without email (placeholder)");
      const values = {
        code: u.user_code,
        name: cleanName(u.name) ?? u.user_code,
        email: email ?? placeholderEmail(u.user_code),
        emailVerified: email !== null && u.email_verified_at !== null,
        phone: normalizePhone(u.phone),
        image: blankToNull(u.picture),
        role: role ?? "member",
        // Test accounts, merged duplicates and all v1 staff accounts (superadmin, admin, viewer;
        // replaced by new province accounts, Dec 2026) are kept for the audit trail but cannot
        // sign in. Their names stay on the reports they reviewed.
        status:
          u.is_active && !isRetiredAccount(u.user_code) && (role ?? "member") === "member"
            ? ("active" as const)
            : ("suspended" as const),
        deletedAt:
          isRetiredAccount(u.user_code) || (role ?? "member") !== "member"
            ? (u.updated_at ?? u.created_at ?? new Date())
            : null,
        regionCode: blankToNull(u.region_code),
        lastActiveAt: u.last_active_at,
        createdAt: u.created_at ?? undefined,
        updatedAt: u.updated_at ?? u.created_at ?? undefined,
      };
      const [row] = await tx
        .insert(schema.users)
        .values(values)
        .onConflictDoUpdate({ target: schema.users.code, set: values })
        .returning({ id: schema.users.id });
      if (!row) throw new Error(`user ${u.user_code} was not saved`);
      userId.set(u.user_code, row.id);
      count("users");

      // Keep a password already set in v2; otherwise carry the v1 bcrypt hash.
      const [existing] = await tx
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .where(
          and(eq(schema.accounts.userId, row.id), eq(schema.accounts.providerId, "credential")),
        );
      if (!existing && u.password) {
        await tx.insert(schema.accounts).values({
          userId: row.id,
          accountId: row.id,
          providerId: "credential",
          password: u.password,
        });
        count("passwords");
      }
    }

    // Merged duplicates: everything that refers to the old code now points at the new account.
    const mergedInto = new Map<string, string>();
    for (const [oldCode, newCode] of MERGE_ACCOUNTS) {
      const target = userId.get(newCode);
      if (!target || !userId.has(oldCode)) {
        warn(`merge ${oldCode} -> ${newCode}: account missing, not merged`);
        continue;
      }
      mergedInto.set(oldCode, newCode);
      userId.set(oldCode, target);
      count("accounts merged into their new account");
    }

    // ---- Member profiles: personal data from each user's latest report ----
    const profiles = await v1`
      SELECT DISTINCT ON (user_code) user_code, nik, birthplace, birthdate::text AS birthdate, gender
      FROM t_issue_recorded ORDER BY user_code, created_at DESC`;
    const ownProfile = new Set(profiles.map((p) => p.user_code as string));
    for (const p of profiles) {
      const id = userId.get(p.user_code);
      if (!id) continue;
      // A merged old account only fills in data the new account has no report of its own for.
      const into = mergedInto.get(p.user_code);
      if (into && ownProfile.has(into)) continue;
      const { nik, valid } = normalizeNik(p.nik);
      if (!valid) warn(`user ${p.user_code}: NIK "${nik}" is not 16 digits`);
      const values = {
        nik,
        birthplace: blankToNull(p.birthplace),
        birthdate: p.birthdate,
        gender: mapGender(p.gender),
      };
      await tx
        .insert(schema.memberProfiles)
        .values({ userId: id, ...values })
        .onConflictDoUpdate({ target: schema.memberProfiles.userId, set: values });
      count("member profiles");
    }

    // ---- Reports ----
    // Reviewer of accepted/rejected reports that lack one, from the review row in their history.
    const reviewerFromHistory = new Map<string, string>();
    for (const h of await v1`
      SELECT issue_code, user_code FROM t_issue_recorded_history
      WHERE status IN ('diterima', 'ditolak') ORDER BY id`)
      reviewerFromHistory.set(h.issue_code, h.user_code);
    // Kelurahan centres replace missing or out-of-Jakarta points (marked "approximate").
    const centre = new Map(
      (
        await tx.execute<{ code: string; x: number; y: number }>(
          sql`SELECT code, ST_X(centroid) AS x, ST_Y(centroid) AS y FROM regions WHERE centroid IS NOT NULL`,
        )
      ).map((r) => [r.code, { x: Number(r.x), y: Number(r.y) }]),
    );
    const reportId = new Map<string, string>();
    const reportMeta = new Map<string, { reporterId: string; createdAt: Date }>();
    const v1Reports = await v1`
      SELECT issue_code, user_code, main_category_code, selected_category_code, custom_category_name,
             title, description, status, issue_location, issue_solution, issue_stakeholder, region_code,
             gps_latlon, is_active, urgency_level, reviewed_by_user_code,
             ${v1Ts("issue_datetime")}, ${v1Ts("created_at")}, ${v1Ts("updated_at")}
      FROM t_issue_recorded ORDER BY id`;
    for (const r of v1Reports) {
      const reporterId = userId.get(r.user_code);
      if (!reporterId) {
        warn(`report ${r.issue_code}: reporter ${r.user_code} not found, skipped`);
        continue;
      }
      // Free-text ("custom") categories map onto the v2 taxonomy.
      const custom = r.selected_category_code === "custom";
      const mapped = custom ? mapCustomCategory(r.custom_category_name ?? "") : null;
      // Trial reports (test category, test account, or "test" text) are kept but marked deleted.
      const isTest =
        mapped?.target === TEST_CATEGORY ||
        TEST_ACCOUNTS.has(r.user_code) ||
        isTestReport(r.title, r.description);
      if (isTest) {
        count("test reports (marked deleted)");
        warn(`report ${r.issue_code}: test report "${cleanLine(r.title)}", marked deleted`);
      }
      if (mapped && mapped.target !== TEST_CATEGORY) count(`custom category -> ${mapped.target}`);
      const categoryCode =
        (mapped && mapped.target !== TEST_CATEGORY ? mapped.target : null) ??
        blankToNull(r.selected_category_code) ??
        blankToNull(r.main_category_code);
      const catId = categoryCode ? categoryId.get(categoryCode) : undefined;
      if (categoryCode && !catId)
        warn(`report ${r.issue_code}: category ${categoryCode} not found`);
      const status = mapStatus(r.status);
      if (!status) warn(`report ${r.issue_code}: unknown status "${r.status}", saved as submitted`);
      const gps = parseGps(r.gps_latlon);
      const usable = gps && inJakarta(gps) ? gps : null;
      const location = usable ?? centre.get(r.region_code) ?? null;
      if (!usable) count("GPS replaced by kelurahan centre");
      // Some v1 rows were inserted without timestamps.
      const createdAt: Date = r.created_at ?? r.issue_datetime;
      const updatedAt: Date = r.updated_at ?? createdAt;

      const title = cleanTitle(r.title) ?? "Tanpa judul";
      const reviewerCode =
        cleanLine(r.reviewed_by_user_code) ??
        (status !== "submitted" ? reviewerFromHistory.get(r.issue_code) : undefined);
      const values = {
        legacyCode: r.issue_code,
        reporterId,
        categoryId: catId ?? null,
        // The pelapor's own wording stays with the report, whatever category it maps to.
        customCategory: cleanLine(r.custom_category_name),
        title,
        description: cleanText(r.description) ?? title,
        occurredAt: fixOccurredAt(r.issue_datetime, createdAt),
        locationText: cleanText(r.issue_location) ?? "Tidak diisi",
        location,
        locationQuality: usable ? null : ("approximate" as const),
        regionCode: r.region_code,
        suggestedAction: cleanText(r.issue_solution),
        stakeholder: cleanLine(r.issue_stakeholder),
        status: status ?? "submitted",
        urgency: r.urgency_level >= 1 ? ("high" as const) : ("normal" as const),
        reviewedBy: reviewerCode ? (userId.get(reviewerCode) ?? null) : null,
        createdAt,
        updatedAt,
        deletedAt: r.is_active && !isTest ? null : updatedAt,
      };
      const [row] = await tx
        .insert(schema.reports)
        .values(values)
        .onConflictDoUpdate({ target: schema.reports.legacyCode, set: values })
        .returning({ id: schema.reports.id });
      if (!row) throw new Error(`report ${r.issue_code} was not saved`);
      reportId.set(r.issue_code, row.id);
      reportMeta.set(r.issue_code, { reporterId, createdAt });
      count("reports");
    }

    // ---- Location quality: GPS points outside the report's own kelurahan ----
    const quality = await tx.execute<{ near_border: number; outside_region: number }>(sql`
      WITH checked AS (
        UPDATE reports r SET location_quality = CASE
            WHEN ST_DWithin(g.boundary::geography, r.location::geography, 500) THEN 'near_border'::location_quality
            ELSE 'outside_region'::location_quality END
        FROM regions g
        WHERE g.code = r.region_code AND r.legacy_code IS NOT NULL AND r.location IS NOT NULL
          AND r.location_quality IS DISTINCT FROM 'approximate'
          AND NOT ST_Contains(g.boundary, r.location)
        RETURNING r.location_quality
      )
      SELECT count(*) FILTER (WHERE location_quality = 'near_border')::int AS near_border,
             count(*) FILTER (WHERE location_quality = 'outside_region')::int AS outside_region
      FROM checked`);
    count("location near kelurahan border", quality[0]?.near_border ?? 0);
    count("location outside kelurahan", quality[0]?.outside_region ?? 0);

    // ---- Attachments: copied into v2 storage (HEIC as JPEG, real size) ----
    const files = await v1`
      SELECT f.issue_code, f.file_name, f.file_path, f.mime_type, f.file_size, ${v1Ts("f.created_at")}
      FROM t_issue_recorded_files f WHERE f.is_active ORDER BY f.id`;
    const fileNo = new Map<string, number>();
    for (const f of files) {
      const id = reportId.get(f.issue_code);
      const meta = reportMeta.get(f.issue_code);
      if (!id || !meta) continue;
      const n = (fileNo.get(f.issue_code) ?? 0) + 1;
      fileNo.set(f.issue_code, n);
      const file = await prepareFile({
        v1Dir: V1_STORAGE_DIR,
        v2Dir: STORAGE_DIR,
        v1Path: f.file_path,
        mime: f.mime_type,
        issueCode: f.issue_code,
        n,
        createdAt: meta.createdAt,
        dryRun,
      });
      if (!file) {
        warn(`report ${f.issue_code}: file ${f.file_path} missing on disk, skipped`);
        continue;
      }
      if (file.converted) count("HEIC converted to JPEG");
      const originalName = file.converted
        ? String(f.file_name).replace(/\.hei[cf]$/i, ".jpg")
        : f.file_name;
      const inserted = await tx
        .insert(schema.reportAttachments)
        .values({
          reportId: id,
          uploadedBy: meta.reporterId,
          storageKey: file.key,
          originalName,
          mimeType: file.mime,
          sizeBytes: file.size,
          createdAt: f.created_at ?? meta.createdAt,
        })
        .onConflictDoNothing({ target: schema.reportAttachments.storageKey })
        .returning({ id: schema.reportAttachments.id });
      count("attachments", inserted.length);
      if (!inserted.length) {
        const [owner] = await tx
          .select({ reportId: schema.reportAttachments.reportId })
          .from(schema.reportAttachments)
          .where(eq(schema.reportAttachments.storageKey, file.key));
        if (owner?.reportId !== id)
          warn(
            `report ${f.issue_code}: file ${file.key} already belongs to another report, skipped`,
          );
      }
    }

    // ---- Timeline: rebuilt from v1 history on every run ----
    const migratedReportIds = [...reportId.values()];
    if (migratedReportIds.length) {
      await tx
        .delete(schema.reportEvents)
        .where(inArray(schema.reportEvents.reportId, migratedReportIds));
    }
    const history = await v1`
      SELECT issue_code, user_code, status, title, message, ${v1Ts("created_at")}
      FROM t_issue_recorded_history ORDER BY id`;
    const historyByReport = new Map<string, postgres.Row[]>();
    for (const h of history) {
      const list = historyByReport.get(h.issue_code) ?? [];
      list.push(h);
      historyByReport.set(h.issue_code, list);
    }
    for (const [code, id] of reportId) {
      const meta = reportMeta.get(code);
      if (!meta) continue;
      const events = buildEvents(
        meta,
        (historyByReport.get(code) ?? []).map((h) => ({
          status: h.status,
          title: h.title,
          message: h.message,
          actorId: userId.get(h.user_code) ?? null,
          createdAt: h.created_at ?? meta.createdAt,
        })),
      );
      await tx.insert(schema.reportEvents).values(events.map((e) => ({ ...e, reportId: id })));
      count("report events", events.length);
    }

    // ---- Assignees ----
    const assignments = await v1`
      SELECT issue_code, user_code, added_by, message, ${v1Ts("created_at")}
      FROM t_issue_recorded_assigments ORDER BY id`;
    for (const a of assignments) {
      const rId = reportId.get(a.issue_code);
      const uId = userId.get(a.user_code);
      if (!rId || !uId) continue;
      const inserted = await tx
        .insert(schema.reportAssignees)
        .values({
          reportId: rId,
          userId: uId,
          assignedBy: a.added_by ? (userId.get(a.added_by) ?? null) : null,
          note: blankToNull(a.message),
          createdAt: a.created_at ?? undefined,
        })
        .onConflictDoNothing()
        .returning({ reportId: schema.reportAssignees.reportId });
      count("assignees", inserted.length);
    }

    // ---- Notifications: replaced wholesale, tagged with their v1 id ----
    await tx
      .delete(schema.notifications)
      .where(isNotNull(sql`${schema.notifications.data}->>'legacyId'`));
    const notifications = await v1`
      SELECT id, user_code, label, title, message, url, is_read,
             ${v1Ts("readed_at")}, ${v1Ts("created_at")}, ${v1Ts("updated_at")}
      FROM t_users_notifications ORDER BY id`;
    for (const n of notifications) {
      const uId = userId.get(n.user_code);
      if (!uId) continue;
      await tx.insert(schema.notifications).values({
        userId: uId,
        type: n.label,
        title: n.title,
        body: blankToNull(n.message),
        url: blankToNull(n.url),
        data: { legacyId: n.id },
        readAt: n.readed_at ?? (n.is_read ? (n.updated_at ?? n.created_at) : null),
        createdAt: n.created_at ?? undefined,
      });
      count("notifications");
    }

    // ---- Pages, settings, release notes ----
    for (const p of await v1`SELECT tag, lang, title, content, is_active FROM t_web_contents WHERE label = 'page'`) {
      const values = { title: p.title, body: p.content, isPublished: p.is_active };
      await tx
        .insert(schema.pages)
        .values({ slug: p.tag, locale: p.lang || "id", ...values })
        .onConflictDoUpdate({ target: [schema.pages.slug, schema.pages.locale], set: values });
      count("pages");
    }
    // v1 help FAQ (question = title, answer = content, HTML) becomes the help.faq setting.
    const faq = (
      await v1`SELECT title, content FROM t_web_contents
        WHERE label = 'bantuan' AND tag = 'faq' AND is_active AND (lang = 'id' OR lang IS NULL) ORDER BY id`
    )
      .map((f) => ({
        question: String(f.title ?? "").trim(),
        answer: String(f.content ?? "")
          .replace(/<br\s*\/?>|<\/p>/gi, "\n")
          .replace(/<[^>]+>/g, "")
          .replace(/&nbsp;/g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim(),
      }))
      .filter((f) => f.question.length >= 5 && f.answer.length >= 5)
      .slice(0, 50);
    if (faq.length) {
      await tx
        .insert(schema.settings)
        .values({ key: "help.faq", value: faq })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value: faq } });
      count("faq", faq.length);
    }
    const urgentEmails: string[] = [];
    for (const s of await v1`SELECT label, tag, name, value FROM t_web_settings`) {
      const key = `${s.label}.${s.tag}.${s.name}`;
      await tx
        .insert(schema.settings)
        .values({ key, value: s.value })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value: s.value } });
      count("settings");
      // v1 kept one alert address per row; v2 reads a single list (apps/api/src/report-notify.ts).
      if (
        s.label === "email" &&
        s.tag === "alert" &&
        typeof s.value === "string" &&
        s.value.includes("@")
      )
        urgentEmails.push(s.value.trim());
    }
    await tx
      .insert(schema.settings)
      .values({ key: "notifications.urgentEmails", value: urgentEmails })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: urgentEmails } });
    for (const v of await v1`SELECT version, title, headline, release_date::text AS release_date, items, is_stable FROM t_web_version`) {
      const values = {
        title: v.title,
        headline: v.headline,
        releasedOn: v.release_date,
        items: v.items,
        isStable: v.is_stable,
      };
      await tx
        .insert(schema.appReleases)
        .values({ version: v.version, ...values })
        .onConflictDoUpdate({ target: schema.appReleases.version, set: values });
      count("app releases");
    }

    // ---- AI summaries (table only exists in newer v1 databases) ----
    const [aiTable] = await v1`SELECT to_regclass('t_ai_analyst_summaries') IS NOT NULL AS exists`;
    if (aiTable?.exists) {
      // Newest row wins when v1 holds duplicates for the same region and week.
      const summaries = await v1`
        SELECT DISTINCT ON (region_code, week_start) region_code, week_start::text AS week_start,
               week_end::text AS week_end, status, source, summary, facts, ${v1Ts("generated_at")}
        FROM t_ai_analyst_summaries ORDER BY region_code, week_start, updated_at DESC`;
      for (const s of summaries) {
        const values = {
          weekEnd: s.week_end,
          status: s.status,
          provider: s.source ?? "gemini",
          summary: s.summary,
          facts: s.facts,
          generatedAt: s.generated_at,
        };
        await tx
          .insert(schema.aiSummaries)
          .values({ regionCode: blankToNull(s.region_code), weekStart: s.week_start, ...values })
          .onConflictDoUpdate({
            target: [schema.aiSummaries.regionCode, schema.aiSummaries.weekStart],
            set: values,
          });
        count("ai summaries");
      }
    }

    if (dryRun) throw new DryRunRollback();
  });
} catch (e) {
  if (!(e instanceof DryRunRollback)) throw e;
} finally {
  await v1.end();
  await db.$client.end();
}

console.log(dryRun ? "DRY RUN: nothing was saved.\n" : "Migration committed.\n");
for (const [key, n] of Object.entries(counts)) console.log(`${key.padEnd(24)} ${n}`);
if (warnings.length) {
  console.log(`\n${warnings.length} warning(s):`);
  for (const w of warnings) console.log(`- ${w}`);
}
