import { expect, test } from "vitest";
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

const texts = [
  "Tawuran pelajar di Jalan Daan Mogot malam hari",
  "Tawuran pelajar kembali terjadi di Daan Mogot",
  "Genangan air setinggi lutut di Jalan Kembangan",
  "Pedagang kaki lima menutup trotoar pasar",
];
const day = 86_400_000;
const docs: Doc[] = texts.map((t, i) => ({
  id: `r${i}`,
  at: i * day,
  field: i === 2 ? "bencana" : "trantib",
  district: "31.73.01",
  city: "31.73",
  terms: termsOf(t),
}));
const idf = idfOf(docs.map((d) => d.terms));

function run(list: Doc[]) {
  const clusters: Cluster[] = [];
  const joined: Record<string, string> = {};
  for (const d of list) {
    const unit = vectorOf(d.terms, idf);
    const best = bestCluster(d, unit, clusters);
    const c = best?.cluster ?? emptyCluster(`i${clusters.length}`, d);
    if (!best) clusters.push(c);
    addTo(c, d, unit);
    joined[d.id] = c.id;
  }
  return joined;
}

test("similar reports of the same field join one issue, others start their own", () => {
  const joined = run(docs);
  expect(joined.r1).toBe(joined.r0);
  expect(joined.r2).not.toBe(joined.r0);
  expect(joined.r3).not.toBe(joined.r0);
});

test("an issue quiet for more than 30 days takes no new reports", () => {
  const late = { ...docs[1], id: "late", at: 40 * day } as Doc;
  const joined = run([docs[0] as Doc, late]);
  expect(joined.late).not.toBe(joined.r0);
});
