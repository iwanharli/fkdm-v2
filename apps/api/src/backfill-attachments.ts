// Records the hash and EXIF of attachments stored before they were recorded on upload (v1
// migration, older v2 reports). Watermarked copies need no backfill: they are made on first view.
// Safe to run again: only rows without a hash are read.
//
//   pnpm --filter @fkdm/api attachments:backfill
import { schema } from "@fkdm/db";
import { eq, isNull } from "drizzle-orm";
import { db } from "./db.ts";
import { readExif, sha256 } from "./photos.ts";
import { readReportFile } from "./storage.ts";

const pending = await db
  .select({
    id: schema.reportAttachments.id,
    key: schema.reportAttachments.storageKey,
    mimeType: schema.reportAttachments.mimeType,
  })
  .from(schema.reportAttachments)
  .where(isNull(schema.reportAttachments.sha256));

let done = 0;
let missing = 0;
let withExif = 0;
for (const a of pending) {
  const bytes = await readReportFile(a.key).catch(() => null);
  if (!bytes) {
    missing++;
    continue;
  }
  const exif = a.mimeType.startsWith("image/") ? await readExif(bytes) : null;
  if (exif) withExif++;
  await db
    .update(schema.reportAttachments)
    .set({ sha256: sha256(bytes), exif })
    .where(eq(schema.reportAttachments.id, a.id));
  if (++done % 500 === 0) console.log(`${done}/${pending.length}`);
}
console.log(
  `Selesai: ${done} lampiran dicatat (${withExif} dengan EXIF), ${missing} file tidak ditemukan.`,
);
process.exit(0);
