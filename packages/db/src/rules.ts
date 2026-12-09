import { parseRules, type ReviewRules, RULES_SETTING } from "@fkdm/shared";
import { eq } from "drizzle-orm";
import type { Db } from "./index.ts";
import * as schema from "./schema/index.ts";

/** Review deadlines and early-warning thresholds as set by a superadmin, or the defaults. */
export async function loadRules(db: Db): Promise<ReviewRules> {
  const [row] = await db
    .select({ value: schema.settings.value })
    .from(schema.settings)
    .where(eq(schema.settings.key, RULES_SETTING));
  return parseRules(row?.value);
}
