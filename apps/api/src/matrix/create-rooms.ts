// Creates the chat room of every region that has none yet (v1: `artisan app:matrix generate-room`).
// Usage: pnpm --filter @fkdm/api matrix:rooms
import { schema } from "@fkdm/db";
import { asc } from "drizzle-orm";
import { db } from "../db.ts";
import { createRegionRoom, listRegionRooms } from "./chat.ts";
import { enc, getMatrix, synapse } from "./synapse.ts";

const matrix = await getMatrix();

if (!matrix)
  throw new Error(
    "MATRIX_SERVER_URL, MATRIX_SERVER_NAME, MATRIX_ADMIN_TOKEN and MATRIX_CLIENT_URL must be set",
  );
// The admin account creates hundreds of rooms and later adds members: lift its rate limits.
const { user_id: admin } = await synapse<{ user_id: string }>(
  matrix,
  "GET",
  "/_matrix/client/v3/account/whoami",
);
await synapse(matrix, "POST", `/_synapse/admin/v1/users/${enc(admin)}/override_ratelimit`, {
  messages_per_second: 0,
  burst_count: 0,
});
const existing = await listRegionRooms(matrix);
const regions = await db
  .select({ code: schema.regions.code, name: schema.regions.name })
  .from(schema.regions)
  .orderBy(asc(schema.regions.code));
let created = 0;
for (const r of regions) {
  if (existing.has(r.code)) continue;
  await createRegionRoom(matrix, r.code, r.name);
  created += 1;
  console.log(`created ${r.code} ${r.name}`);
}
console.log(`${created} room(s) created, ${existing.size} already existed`);
process.exit(0);
