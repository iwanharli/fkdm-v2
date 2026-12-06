import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { index, pgTable, smallint, text } from "drizzle-orm/pg-core";
import { ltree, multiPolygon, point } from "./types.ts";

/** Administrative regions (Kemendagri codes): 1 province, 2 city, 3 district, 4 village. */
export const regions = pgTable(
  "regions",
  {
    code: text().primaryKey(),
    parentCode: text().references((): AnyPgColumn => regions.code),
    level: smallint().notNull(),
    name: text().notNull(),
    path: ltree().notNull(),
    centroid: point(),
    boundary: multiPolygon(),
  },
  (t) => [
    index().on(t.parentCode),
    index().using("gist", t.path),
    index().using("gist", t.boundary),
  ],
);
