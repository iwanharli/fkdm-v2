// The issues page: grouped reports (see apps/worker/src/issues) counted for the top bar's region
// and period, inside what the staff member may see.
import { schema } from "@fkdm/db";
import {
  type IssueCard,
  issueLevel,
  type issueReportsInput,
  type issuesListInput,
  regionWithin,
  type z,
} from "@fkdm/shared";
import { type SQL, sql } from "drizzle-orm";
import { reportFilters } from "./reports.ts";
import { rows, TZ } from "./sql.ts";

type Access = { scopeCode: string | null; seesSensitive: boolean };
type Period = { regionCode?: string; days: number | null; from?: string; to?: string };

const SLICES = 14;
const short = (n: string | null) =>
  n?.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ") ?? null;

/** Reports of the period that belong to an issue (aliases r, g as in reportFilters). */
const inPeriod = (access: Access, p: Period) => sql`
  from ${schema.reports} r
  join ${schema.regions} g on g.code = r.region_code
  join ${schema.issueReports} ir on ir.report_id = r.id
  where ${reportFilters(access, {
    days: p.days,
    from: p.from,
    to: p.to,
    regionCode: regionWithin(p.regionCode, access.scopeCode) ?? undefined,
  })} and r.status <> 'rejected'`;

/** First and last day of the period (WIB), for the charts. */
function rangeOf(p: Period, firstSeen: Date | null) {
  const day = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
  const to = p.to ?? day(new Date());
  const from =
    p.from ??
    (p.days
      ? day(new Date(Date.now() - (p.days - 1) * 86_400_000))
      : firstSeen
        ? day(firstSeen)
        : to);
  return { from, to };
}

export async function listIssues(access: Access, input: z.output<typeof issuesListInput>) {
  const found = await rows<{
    id: string;
    n: number;
    urgent: number;
    waiting: number;
    accepted: number;
    first: string;
    last: string;
    medianH: number | null;
    title: string;
    summary: string | null;
    kind: "gangguan" | "kegiatan" | "rutin";
    provider: string;
    actors: string[];
    aspects: string[];
    keywords: string[];
    issueFirst: string;
    field: string | null;
    fieldColor: string | null;
    place: string | null;
    total: number;
  }>(sql`
    with agg as (
      select ir.issue_id, count(*)::int as n,
        count(*) filter (where r.urgency = 'high')::int as urgent,
        count(*) filter (where r.status = 'submitted')::int as waiting,
        count(*) filter (where r.status = 'accepted')::int as accepted,
        min(r.created_at) as first, max(r.created_at) as last,
        (percentile_cont(0.5) within group (order by extract(epoch from r.reviewed_at - r.created_at) / 3600)
          filter (where r.reviewed_at is not null))::float as "medianH",
        mode() within group (order by left(r.region_code, 8)) as district
      ${inPeriod(access, input)}
      group by ir.issue_id
      having count(*) >= 2
    )
    select i.id, agg.n, agg.urgent, agg.waiting, agg.accepted, agg.first::text, agg.last::text,
      agg."medianH", i.title, i.summary, i.kind, i.provider, i.actors, i.aspects, i.keywords,
      i.first_at::text as "issueFirst", f.name as field, f.color as "fieldColor", d.name as place,
      (select count(*)::int from ${schema.issueReports} x where x.issue_id = i.id) as total
    from agg join ${schema.issues} i on i.id = agg.issue_id
    left join ${schema.categories} f on f.id = i.field_id
    left join ${schema.regions} d on d.code = agg.district`);

  const counts = { gangguan: 0, kegiatan: 0, rutin: 0 };
  for (const f of found) counts[f.kind] += 1;
  const q = input.q?.toLowerCase();
  const range = rangeOf(
    input,
    found.length ? new Date(Math.min(...found.map((f) => new Date(f.first).getTime()))) : null,
  );
  const periodStart = new Date(`${range.from}T00:00:00+07:00`).getTime();
  const rank = { tinggi: 3, sedang: 2, rendah: 1 } as const;
  const listed = found
    .filter((f) => f.kind === input.kind)
    .filter(
      (f) =>
        !q ||
        [f.title, f.summary ?? "", ...f.keywords, ...f.aspects].some((t) =>
          t.toLowerCase().includes(q),
        ),
    )
    .map((f) => ({ ...f, level: f.kind === "gangguan" ? issueLevel(f.n, f.urgent) : null }))
    .sort(
      (a, b) =>
        (b.level ? rank[b.level] : 0) - (a.level ? rank[a.level] : 0) ||
        b.urgent - a.urgent ||
        b.n - a.n ||
        b.last.localeCompare(a.last),
    );
  const page = listed.slice((input.page - 1) * input.pageSize, input.page * input.pageSize);

  // Per shown issue: reports per slice of the period and the two most common categories.
  const ids = page.map((p) => p.id);
  const [slices, cats] = ids.length
    ? await Promise.all([
        rows<{ id: string; slice: number; n: number }>(sql`
          select ir.issue_id::text as id,
            least(${SLICES}, greatest(1, width_bucket(
              extract(epoch from r.created_at),
              extract(epoch from (${range.from}::date)::timestamp at time zone ${TZ}),
              extract(epoch from (${range.to}::date + 1)::timestamp at time zone ${TZ}),
              ${SLICES}))) as slice,
            count(*)::int as n
          ${inPeriod(access, input)} and ${inIds(ids)}
          group by 1, 2`),
        rows<{ id: string; name: string; n: number }>(sql`
          select ir.issue_id::text as id,
            (select c.name from ${schema.categories} c where c.id = r.category_id) as name,
            count(*)::int as n
          ${inPeriod(access, input)} and ${inIds(ids)}
          group by 1, 2`),
      ])
    : [[], []];

  const items = page.map(
    (f): IssueCard => ({
      id: f.id,
      title: f.title,
      summary: f.summary,
      kind: f.kind,
      level: f.level,
      ai: f.provider !== "template",
      field: f.field,
      fieldColor: f.fieldColor,
      categories: cats
        .filter((c) => c.id === f.id)
        .sort((a, b) => b.n - a.n)
        .slice(0, 2)
        .map((c) => c.name),
      place: short(f.place),
      actors: f.actors,
      aspects: f.aspects,
      keywords: f.keywords.slice(0, 4),
      count: f.n,
      total: f.total,
      urgent: f.urgent,
      waiting: f.waiting,
      accepted: f.accepted,
      medianHours: f.medianH === null ? null : Math.round(f.medianH * 10) / 10,
      firstAt: new Date(f.first),
      lastAt: new Date(f.last),
      isNew: new Date(f.issueFirst).getTime() >= periodStart,
      daily: Array.from(
        { length: SLICES },
        (_, i) => slices.find((s) => s.id === f.id && s.slice === i + 1)?.n ?? 0,
      ),
    }),
  );
  return { items, total: listed.length, page: input.page, pageSize: input.pageSize, counts, range };
}

const inIds = (ids: string[]): SQL =>
  sql`ir.issue_id in (${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )})`;

export async function issueReports(access: Access, input: z.output<typeof issueReportsInput>) {
  const found = await rows<{
    code: string;
    title: string;
    place: string | null;
    status: "submitted" | "accepted" | "rejected";
    urgency: "normal" | "high";
    createdAt: string;
  }>(sql`
    select r.code, r.title, g.name as place, r.status, r.urgency, r.created_at::text as "createdAt"
    ${inPeriod(access, input)} and ir.issue_id = ${input.issueId}
    order by r.created_at desc limit 200`);
  return found.map((r) => ({ ...r, createdAt: new Date(r.createdAt) }));
}
