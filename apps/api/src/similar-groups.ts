// Groups of similar reports in the admin list: reports that are probably about the same incident,
// so they can be decided together. Same rules as the similar-reports card on a report (within
// 2 days: the same reporter with the same text, or someone else close by, same category, with
// similar words). Reports joined through others share a group (A~B, B~C: A, B, C); the earliest
// report of a group is its main report.
import { HIDDEN_REPORTER, type reportsListInput, type z } from "@fkdm/shared";
import { sql } from "drizzle-orm";
import { groupPairs } from "./group-pairs.ts";
import { type Access, reporterVisible, reportFilters } from "./reports.ts";
import { rows } from "./sql.ts";

/** Reports looked at, newest first; a waiting queue is far smaller in practice. */
const LIMIT = 500;
const WITHIN_SECONDS = 48 * 3600;

type Pair = {
  a: string;
  b: string;
  titleSimilarity: number;
  textSimilarity: number;
  distanceM: number | null;
  sameReporter: boolean;
  sameCategory: boolean;
};

type Item = {
  id: string;
  code: string;
  title: string;
  status: "submitted" | "accepted" | "rejected";
  urgency: "normal" | "high";
  createdAt: string;
  regionName: string;
  categoryName: string | null;
  reporterName: string;
  attachments: number;
};

export async function similarGroups(access: Access, input: z.output<typeof reportsListInput>) {
  const where = reportFilters(access, input);
  const byStatus = input.status ? sql` and r.status = ${input.status}` : sql``;
  const pairs = await rows<Pair>(sql`
    with s as (
      select r.id, r.title, r.description, r.location, r.created_at, r.category_id, r.reporter_id
      from reports r join regions g on g.code = r.region_code
      where ${where}${byStatus}
      order by r.created_at desc
      limit ${LIMIT}
    ), p as (
      select a.id as a, b.id as b,
        similarity(lower(a.title), lower(b.title)) as ts,
        similarity(lower(a.description), lower(b.description)) as xs,
        ST_Distance(a.location::geography, b.location::geography) as d,
        a.reporter_id = b.reporter_id as same,
        a.category_id is not distinct from b.category_id as cat
      from s a join s b on a.id < b.id
        and abs(extract(epoch from a.created_at - b.created_at)) < ${WITHIN_SECONDS}
    )
    select a, b, round(ts::numeric, 2)::float as "titleSimilarity",
      round(xs::numeric, 2)::float as "textSimilarity", d as "distanceM",
      same as "sameReporter", cat as "sameCategory"
    from p
    where (same and (xs >= 0.9 or (ts >= 0.6 and xs >= 0.5 and coalesce(d, 0) <= 500)))
      or (not same and cat and d <= 300 and greatest(ts, xs) >= 0.35)
  `);
  if (!pairs.length) return { groups: [] };

  const ids = [...new Set(pairs.flatMap((p) => [p.a, p.b]))];
  const visible = reporterVisible(access);
  const items = await rows<Item>(sql`
    select r.id, r.code, r.title, r.status, r.urgency, r.created_at as "createdAt",
      g.name as "regionName", c.name as "categoryName",
      case when ${visible} then u.name else ${HIDDEN_REPORTER} end as "reporterName",
      (select count(*)::int from report_attachments a where a.report_id = r.id) as attachments
    from reports r
    join regions g on g.code = r.region_code
    join users u on u.id = r.reporter_id
    left join categories c on c.id = r.category_id
    where r.id in ${ids}
  `);
  const byId = new Map(items.map((i) => [i.id, i]));
  const pairOf = (x: string, y: string) =>
    pairs.find((p) => (p.a === x && p.b === y) || (p.a === y && p.b === x));

  const groups = groupPairs(pairs)
    .map((members) => {
      const list = members
        .map((id) => byId.get(id))
        .filter((i): i is Item => !!i)
        .sort((x, y) => x.createdAt.localeCompare(y.createdAt));
      const [main, ...rest] = list;
      if (!main) return null;
      const clean = ({ id: _, ...i }: Item) => ({ ...i, createdAt: new Date(i.createdAt) });
      return {
        main: clean(main),
        members: rest.map((m) => {
          // Why it is here: its likeness to the main report, else to the closest one in the group.
          const direct = pairOf(main.id, m.id);
          const best =
            direct ??
            pairs
              .filter((p) => p.a === m.id || p.b === m.id)
              .sort(
                (p, q) =>
                  Math.max(q.titleSimilarity, q.textSimilarity) -
                  Math.max(p.titleSimilarity, p.textSimilarity),
              )[0];
          return {
            ...clean(m),
            viaMain: !!direct,
            titleSimilarity: best?.titleSimilarity ?? 0,
            textSimilarity: best?.textSimilarity ?? 0,
            distanceM: best?.distanceM === null || !best ? null : Number(best.distanceM),
            sameReporter: best?.sameReporter ?? false,
            sameCategory: best?.sameCategory ?? false,
          };
        }),
      };
    })
    .filter((g) => g !== null)
    // Groups with an urgent report first, then the most recent activity.
    .sort((x, y) => {
      const urgent = (g: typeof x) =>
        [g.main, ...g.members].some((r) => r.urgency === "high") ? 1 : 0;
      const last = (g: typeof x) =>
        Math.max(...[g.main, ...g.members].map((r) => r.createdAt.getTime()));
      return urgent(y) - urgent(x) || last(y) - last(x);
    });
  return { groups };
}
