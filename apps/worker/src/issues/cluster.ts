// Grouping reports into issues, without a database: TF-IDF word vectors (single words and word
// pairs), compared with each issue's running centroid. A report joins the closest issue of the
// same field that was active in the last 30 days when it is similar enough, with a small bonus for
// the same district or city; otherwise it starts a new issue. Incremental, so issues stay stable.
import { keywordTokens } from "@fkdm/shared";

export type Vector = Map<string, number>;

export type Doc = {
  id: string;
  /** Milliseconds since epoch. */
  at: number;
  field: string;
  district: string;
  city: string;
  terms: string[];
};

export type Cluster = {
  id: string;
  field: string;
  lastAt: number;
  /** Sum of the members' unit vectors. */
  sum: Vector;
  districts: Map<string, number>;
  cities: Map<string, number>;
  size: number;
};

export const JOIN_SCORE = 0.3;
const SAME_DISTRICT = 0.08;
const SAME_CITY = 0.04;
const ACTIVE_MS = 30 * 86_400_000;

/** Words and adjacent word pairs of a report's title and description. */
export function termsOf(text: string): string[] {
  const words = keywordTokens(text);
  const pairs = words.slice(1).map((w, i) => `${words[i]} ${w}`);
  return [...words, ...pairs];
}

/** Inverse document frequency over all documents (smoothed). */
export function idfOf(docs: string[][]): Map<string, number> {
  const df = new Map<string, number>();
  for (const terms of docs) for (const t of new Set(terms)) df.set(t, (df.get(t) ?? 0) + 1);
  const n = docs.length;
  return new Map([...df].map(([t, d]) => [t, Math.log((n + 1) / (d + 1)) + 1]));
}

/** Unit TF-IDF vector; word pairs weigh more, as they say more. */
export function vectorOf(terms: string[], idf: Map<string, number>): Vector {
  const v: Vector = new Map();
  for (const t of terms)
    v.set(t, (v.get(t) ?? 0) + (t.includes(" ") ? 1.5 : 1) * (idf.get(t) ?? 1));
  const norm = Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0)) || 1;
  for (const [t, x] of v) v.set(t, x / norm);
  return v;
}

export function cosine(unit: Vector, other: Vector): number {
  let dot = 0;
  let norm = 0;
  for (const x of other.values()) norm += x * x;
  if (!norm) return 0;
  for (const [t, x] of unit) dot += x * (other.get(t) ?? 0);
  return dot / Math.sqrt(norm);
}

export function emptyCluster(id: string, doc: Doc): Cluster {
  return {
    id,
    field: doc.field,
    lastAt: doc.at,
    sum: new Map(),
    districts: new Map(),
    cities: new Map(),
    size: 0,
  };
}

export function addTo(c: Cluster, doc: Doc, unit: Vector) {
  for (const [t, x] of unit) c.sum.set(t, (c.sum.get(t) ?? 0) + x);
  c.districts.set(doc.district, (c.districts.get(doc.district) ?? 0) + 1);
  c.cities.set(doc.city, (c.cities.get(doc.city) ?? 0) + 1);
  c.lastAt = Math.max(c.lastAt, doc.at);
  c.size += 1;
}

/** The issue a report joins, with its score, or null when none is close enough. */
export function bestCluster(doc: Doc, unit: Vector, clusters: Iterable<Cluster>) {
  let best: { cluster: Cluster; score: number } | null = null;
  for (const c of clusters) {
    if (c.field !== doc.field || doc.at - c.lastAt > ACTIVE_MS) continue;
    const place = c.districts.has(doc.district)
      ? SAME_DISTRICT
      : c.cities.has(doc.city)
        ? SAME_CITY
        : 0;
    const score = cosine(unit, c.sum) + place;
    if (score >= JOIN_SCORE && (!best || score > best.score)) best = { cluster: c, score };
  }
  return best;
}
