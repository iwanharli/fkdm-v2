// The watermarked copy of a photo attachment, made on first view and cached next to the originals.
import { schema } from "@fkdm/db";
import { sql } from "drizzle-orm";
import { watermark } from "./photos.ts";
import { rows } from "./sql.ts";
import { readReportFile, readStoredFile, writeStoredFile } from "./storage.ts";

// Bump to redraw every cached copy after a design change.
const VERSION = "v2";

/** The watermarked copy of a photo attachment, made once and then read from the cache. */
export async function displayPhoto(attachmentId: string): Promise<Buffer | null> {
  const cacheKey = `display/${VERSION}/${attachmentId}.webp`;
  const cached = await readStoredFile(cacheKey).catch(() => null);
  if (cached) return cached;
  const [a] = await rows<{
    key: string;
    code: string;
    occurredAt: string;
    regionCode: string;
    regionName: string | null;
    sensitive: boolean;
  }>(sql`
    select a.storage_key as key, r.code, r.occurred_at as "occurredAt", r.region_code as "regionCode", g.name as "regionName", r.sensitive
    from ${schema.reportAttachments} a join ${schema.reports} r on r.id = a.report_id
    left join ${schema.regions} g on g.code = r.region_code
    where a.id = ${attachmentId}`);
  if (!a) return null;
  const original = await readReportFile(a.key).catch(() => null);
  if (!original) return null;
  // Villages have the longest codes (31.71.01.1001); higher regions keep their own name.
  // Sensitive reports print no place: a photo passed around should not point to its village.
  const place = a.sensitive
    ? null
    : a.regionName
      ? a.regionCode.length > 8
        ? `Kel. ${a.regionName}`
        : a.regionName
      : null;
  const out = await watermark(original, {
    code: a.code,
    occurredAt: new Date(a.occurredAt),
    place,
  });
  await writeStoredFile(cacheKey, out).catch(() => {}); // A failed cache write only costs a redraw.
  return out;
}
