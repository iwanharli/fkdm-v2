// Keeps the issues up to date: new reports join an issue (or start one), reports that were
// rejected or deleted leave, and issues that grew are named again (by AI when it is set up).
// Run every few hours by the worker; by hand: pnpm --filter @fkdm/worker issues.
import { randomUUID } from "node:crypto";
import { AiError, aiKeyOf, deepseekChat, loadAiSettings, recordAiUsage, schema } from "@fkdm/db";
import { keywordTokens, priceOf, redactText, topPhrases } from "@fkdm/shared";
import { inArray, type SQL, sql } from "drizzle-orm";
import { db } from "../db.ts";
import {
  addTo,
  bestCluster,
  type Cluster,
  type Doc,
  emptyCluster,
  idfOf,
  termsOf,
  vectorOf,
} from "./cluster.ts";
import {
  ISSUE_SYSTEM_PROMPT,
  type IssueFacts,
  type IssueName,
  issuePrompt,
  parseIssueNames,
  templateName,
} from "./naming.ts";

const TZ = "Asia/Jakarta";
const rows = async <T>(q: SQL) => (await db.execute(q)) as unknown as T[];
const short = (n: string) =>
  n.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ");

/** Puts every report not yet in an issue into one; returns how many joined. */
export async function groupIssues(): Promise<number> {
  // Rejected or deleted reports leave their issue; an issue left empty goes.
  await db.execute(sql`delete from ${schema.issueReports} ir using ${schema.reports} r
    where r.id = ir.report_id and (r.deleted_at is not null or r.status = 'rejected')`);
  await db.execute(sql`delete from ${schema.issues} i
    where not exists (select 1 from ${schema.issueReports} ir where ir.issue_id = i.id)`);

  const found = await rows<{
    id: string;
    at: string;
    field: string;
    region: string;
    text: string;
    issueId: string | null;
  }>(sql`
    select r.id, r.created_at::text as at,
      (case when gp.id is not null then p.id else c.id end)::text as field,
      r.region_code as region, r.title || '. ' || r.description as text, ir.issue_id::text as "issueId"
    from ${schema.reports} r
    join ${schema.categories} c on c.id = r.category_id
    left join ${schema.categories} p on p.id = c.parent_id
    left join ${schema.categories} gp on gp.id = p.parent_id
    left join ${schema.issueReports} ir on ir.report_id = r.id
    where r.deleted_at is null and r.status <> 'rejected'
    order by r.created_at`);
  const docs = found.map((r) => ({
    doc: {
      id: r.id,
      at: new Date(r.at).getTime(),
      field: r.field,
      district: r.region.slice(0, 8),
      city: r.region.slice(0, 5),
      terms: termsOf(r.text),
    } satisfies Doc,
    issueId: r.issueId,
  }));
  const idf = idfOf(docs.map((d) => d.doc.terms));

  // Issues as they stand, rebuilt from their members.
  const clusters = new Map<string, Cluster>();
  for (const { doc, issueId } of docs) {
    if (!issueId) continue;
    let c = clusters.get(issueId);
    if (!c) {
      c = emptyCluster(issueId, doc);
      clusters.set(issueId, c);
    }
    addTo(c, doc, vectorOf(doc.terms, idf));
  }

  // New reports, oldest first, so an issue grows in the order things were reported.
  const created: { id: string; fieldId: string; at: Date }[] = [];
  const joined: { reportId: string; issueId: string; score: number }[] = [];
  for (const { doc, issueId } of docs) {
    if (issueId) continue;
    const unit = vectorOf(doc.terms, idf);
    const best = bestCluster(doc, unit, clusters.values());
    let c = best?.cluster;
    if (!c) {
      c = emptyCluster(randomUUID(), doc);
      clusters.set(c.id, c);
      created.push({ id: c.id, fieldId: doc.field, at: new Date(doc.at) });
    }
    addTo(c, doc, unit);
    joined.push({
      reportId: doc.id,
      issueId: c.id,
      score: best ? Math.round(best.score * 100) / 100 : 1,
    });
  }
  if (!joined.length) return 0;

  for (let i = 0; i < created.length; i += 500)
    await db.insert(schema.issues).values(
      created.slice(i, i + 500).map((c) => ({
        id: c.id,
        fieldId: c.fieldId,
        title: "Isu baru",
        firstAt: c.at,
        lastAt: c.at,
      })),
    );
  for (let i = 0; i < joined.length; i += 1000)
    await db.insert(schema.issueReports).values(joined.slice(i, i + 1000));
  const touched = [...new Set(joined.map((j) => j.issueId))];
  for (let i = 0; i < touched.length; i += 1000)
    await db.execute(sql`
      update ${schema.issues} i set first_at = s.first, last_at = s.last, updated_at = now()
      from (select ir.issue_id, min(r.created_at) as first, max(r.created_at) as last
        from ${schema.issueReports} ir join ${schema.reports} r on r.id = ir.report_id
        where ir.issue_id in (${sql.join(
          touched.slice(i, i + 1000).map((id) => sql`${id}::uuid`),
          sql`, `,
        )})
        group by ir.issue_id) s
      where i.id = s.issue_id`);
  return joined.length;
}

async function factsOf(issueId: string, key: string, excerpts: boolean): Promise<IssueFacts> {
  const members = await rows<{
    text: string;
    reporterName: string | null;
    root: string;
    category: string;
    field: string;
    district: string | null;
    urgent: boolean;
    day: string;
  }>(sql`
    select r.title || '. ' || r.description as text, u.name as "reporterName",
      coalesce(gp.code, p.code, c.code) as root, c.name as category,
      coalesce(case when gp.id is not null then p.name end, c.name) as field,
      d.name as district, r.urgency = 'high' as urgent,
      (r.created_at at time zone ${TZ})::date::text as day
    from ${schema.issueReports} ir
    join ${schema.reports} r on r.id = ir.report_id
    join ${schema.categories} c on c.id = r.category_id
    left join ${schema.categories} p on p.id = c.parent_id
    left join ${schema.categories} gp on gp.id = p.parent_id
    left join ${schema.regions} d on d.code = left(r.region_code, 8)
    left join ${schema.users} u on u.id = r.reporter_id
    where ir.issue_id = ${issueId}
    order by r.created_at`);
  const count = (list: (string | null)[]) =>
    [...list.reduce((m, x) => (x ? m.set(x, (m.get(x) ?? 0) + 1) : m), new Map<string, number>())]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, n]) => ({ name, count: n }));
  // Reporters often sign their reports: phrases with a word of a reporter's name are left out.
  const nameWords = new Set(
    members.flatMap((m) => (m.reporterName ? keywordTokens(m.reporterName) : [])),
  );
  const phrases = topPhrases(
    members.map((m) => ({ text: m.text })),
    20,
  )
    .map((p) => p.phrase)
    .filter((p) => !p.split(" ").some((w) => nameWords.has(w)))
    .slice(0, 6);
  return {
    key,
    field: members[0]?.field ?? "Tanpa bidang",
    // Laporan Kejadian (LK) is field work; Informasi Awal and v1 fields are threat categories.
    threatCategory: members.some((m) => !m.root.startsWith("LK")),
    size: members.length,
    urgent: members.filter((m) => m.urgent).length,
    first: members[0]?.day ?? "",
    last: members.at(-1)?.day ?? "",
    categories: count(members.map((m) => m.category)),
    places: count(members.map((m) => (m.district ? short(m.district) : null))),
    phrases,
    // Report text leaves the server only when a superadmin allowed it, and redacted.
    excerpts: excerpts ? members.slice(-4).map((m) => redactText(m.text, 160)) : [],
  };
}

/**
 * Names issues of two or more reports that are new, grew by half since they were named, or still
 * carry a template name while AI is available. `limit` caps one round.
 */
export async function nameIssues(limit = 240): Promise<number> {
  const ai = await loadAiSettings(db);
  const apiKey = ai.enabled ? aiKeyOf(ai) : null;
  const due = await rows<{ id: string; size: number }>(sql`
    select i.id, count(*)::int as size
    from ${schema.issues} i join ${schema.issueReports} ir on ir.issue_id = i.id
    group by i.id
    having count(*) >= 2 and (
      i.named_size = 0
      or (count(*) >= ceil(i.named_size * 1.5) and count(*) - i.named_size >= 2)
      or ${apiKey ? sql`i.provider = 'template'` : sql`false`})
    order by max(i.last_at) desc
    limit ${limit}`);
  if (!due.length) return 0;

  const facts = await Promise.all(
    due.map((d, i) => factsOf(d.id, String(i + 1), ai.includeExcerpts)),
  );
  const names = new Map<string, IssueName>();
  let provider = "template";
  if (apiKey) {
    provider = `deepseek:${ai.agencyModel}`;
    for (let i = 0; i < facts.length; i += 8) {
      const batch = facts.slice(i, i + 8);
      const started = Date.now();
      const usage = {
        purpose: "issue" as const,
        model: ai.agencyModel,
        prices: priceOf(ai.prices, ai.agencyModel),
        regionCode: null,
        weekStart: null,
      };
      try {
        const { text, tokens } = await deepseekChat({
          apiKey,
          model: ai.agencyModel,
          system: ISSUE_SYSTEM_PROMPT,
          user: issuePrompt(batch),
          json: true,
          maxTokens: 12000,
        });
        const got = parseIssueNames(text, new Set(batch.map((f) => f.key)));
        for (const [k, v] of got) names.set(k, v);
        await recordAiUsage(db, {
          ...usage,
          tokens,
          durationMs: Date.now() - started,
          ok: got.size > 0,
          error: got.size ? null : "Jawaban AI tidak sesuai format nama isu",
        });
      } catch (error) {
        // Those issues keep the template name this round; the next round tries again.
        await recordAiUsage(db, {
          ...usage,
          tokens:
            error instanceof AiError
              ? error.tokens
              : {
                  promptTokens: 0,
                  cacheHitTokens: 0,
                  cacheMissTokens: 0,
                  completionTokens: 0,
                  reasoningTokens: 0,
                },
          durationMs: Date.now() - started,
          ok: false,
          error: (error as Error).message,
        }).catch(() => {});
      }
    }
  }

  for (const [i, d] of due.entries()) {
    const f = facts[i] as IssueFacts;
    const n = names.get(f.key);
    const name = n ?? templateName(f);
    await db
      .update(schema.issues)
      .set({
        title: name.title,
        kind: name.kind,
        summary: name.summary,
        actors: name.actors,
        aspects: name.aspects,
        keywords: f.phrases,
        provider: n ? provider : "template",
        namedSize: d.size,
        namedAt: new Date(),
      })
      .where(inArray(schema.issues.id, [d.id]));
  }
  return due.length;
}

/** One round: group new reports, then name what changed. */
export async function refreshIssues() {
  const joined = await groupIssues();
  const named = await nameIssues();
  return joined + named;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const joined = await groupIssues();
  console.log(`${joined} report(s) grouped`);
  let named = 0;
  // Rounds of 240 until all are named (capped, in case AI keeps failing and names stay templates).
  for (let round = 0; round < 20; round += 1) {
    const n = await nameIssues();
    named += n;
    if (!n) break;
  }
  console.log(`${named} issue(s) named`);
  process.exit(0);
}
