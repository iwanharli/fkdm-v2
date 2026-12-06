import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { boolean, index, pgTable, smallint, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, updatedAt } from "./types.ts";

/** Report category tree. Reports point at a leaf; parents are derived from the tree. */
export const categories = pgTable(
  "categories",
  {
    id: id(),
    code: text().notNull().unique(),
    parentId: uuid().references((): AnyPgColumn => categories.id, { onDelete: "restrict" }),
    name: text().notNull(),
    description: text(),
    icon: text(),
    color: text(),
    sortOrder: smallint().notNull().default(0),
    // Retired categories stay readable for old reports but are hidden from new ones.
    isActive: boolean().notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.parentId)],
);
