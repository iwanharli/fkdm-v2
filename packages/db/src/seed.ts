// Reference data: DKI Jakarta regions and the report category taxonomy (from v1, Oct 2026).
// Idempotent: safe to run again; existing rows are updated by code.
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { createDb } from "./index.ts";
import { categories, regions } from "./schema/index.ts";

type RegionRow = { code: string; name: string; lat: number; lng: number; boundaryWkt: string };
type CategoryRow = {
  code: string;
  parentCode: string | null;
  name: string;
  description: string;
  color?: string;
};

const readJson = <T>(file: string): T =>
  JSON.parse(readFileSync(new URL(`../seed-data/${file}`, import.meta.url), "utf8"));

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
const db = createDb(process.env.DATABASE_URL);

await db.transaction(async (tx) => {
  // Parents first: shorter codes are higher levels ('31' > '31.01' > '31.01.01' > '31.01.01.1001').
  const regionRows = readJson<RegionRow[]>("regions-dki-jakarta.json").sort(
    (a, b) => a.code.length - b.code.length,
  );
  for (const r of regionRows) {
    const parts = r.code.split(".");
    const values = {
      code: r.code,
      parentCode: parts.length > 1 ? parts.slice(0, -1).join(".") : null,
      level: parts.length,
      name: r.name,
      path: r.code,
      centroid: { x: r.lng, y: r.lat },
      // A few source polygons (Kepulauan Seribu) have nested shells; repair, keep polygons only.
      boundary: sql`ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_GeomFromText(${r.boundaryWkt}, 4326)), 3))`,
    };
    await tx
      .insert(regions)
      .values(values)
      .onConflictDoUpdate({ target: regions.code, set: values });
  }

  const idByCode = new Map<string, string>();
  const colorByCode = new Map<string, string>();
  const sortByParent = new Map<string | null, number>();
  for (const c of readJson<CategoryRow[]>("categories.json")) {
    const parentId = c.parentCode ? idByCode.get(c.parentCode) : undefined;
    if (c.parentCode && !parentId)
      throw new Error(`Category ${c.code}: parent ${c.parentCode} not seeded yet`);
    const color =
      c.color ?? (c.parentCode ? colorByCode.get(c.parentCode) : undefined) ?? "#607D8B";
    const sortOrder = sortByParent.get(c.parentCode) ?? 0;
    sortByParent.set(c.parentCode, sortOrder + 1);

    const values = {
      code: c.code,
      parentId: parentId ?? null,
      name: c.name,
      description: c.description,
      color,
      sortOrder,
      isActive: true,
    };
    const [row] = await tx
      .insert(categories)
      .values(values)
      .onConflictDoUpdate({ target: categories.code, set: values })
      .returning({ id: categories.id });
    if (!row) throw new Error(`Category ${c.code} was not saved`);
    idByCode.set(c.code, row.id);
    colorByCode.set(c.code, color);
  }

  console.log(`Seeded ${regionRows.length} regions and ${idByCode.size} categories.`);
});

await db.$client.end();
