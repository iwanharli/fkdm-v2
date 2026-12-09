// Hand the chat over to a new Matrix admin account, before its token replaces MATRIX_ADMIN_TOKEN:
//   pnpm --filter @fkdm/api matrix:handover @admin-baru:server
// Run with the OLD admin's token still in MATRIX_ADMIN_TOKEN. The new account becomes a server
// admin and gets full power in every room (the region rooms were created by the old admin, and
// the API needs that power to add and remove members). Safe to run again.
import { enc, matrix, synapse } from "./synapse.ts";

if (!matrix)
  throw new Error(
    "Set MATRIX_SERVER_URL, MATRIX_SERVER_NAME, MATRIX_CLIENT_URL, MATRIX_ADMIN_TOKEN",
  );
const m = matrix;
const target = process.argv[2]?.toLowerCase();
if (!target || !/^@[a-z0-9._=\-/]+:.+$/.test(target))
  throw new Error("Usage: matrix:handover @user:server (the new admin's Matrix id)");

const { user_id: current } = await synapse<{ user_id: string }>(
  m,
  "GET",
  "/_matrix/client/v3/account/whoami",
);
if (current === target) throw new Error("That account is already the one in MATRIX_ADMIN_TOKEN.");

const user = await synapse<{ admin: boolean; deactivated: boolean }>(
  m,
  "GET",
  `/_synapse/admin/v2/users/${enc(target)}`,
).catch(() => null);
if (!user) throw new Error(`${target} does not exist on the homeserver; create it first.`);
if (user.deactivated) throw new Error(`${target} is deactivated.`);
if (!user.admin) {
  await synapse(m, "PUT", `/_synapse/admin/v2/users/${enc(target)}`, { admin: true });
  console.log(`${target} is now a server admin`);
}
await synapse(m, "POST", `/_synapse/admin/v1/users/${enc(target)}/override_ratelimit`, {
  messages_per_second: 0,
  burst_count: 0,
});

let from = 0;
let done = 0;
let failed = 0;
for (;;) {
  const page = await synapse<{
    rooms: { room_id: string; name: string | null }[];
    next_batch?: number;
  }>(m, "GET", `/_synapse/admin/v1/rooms?limit=500&from=${from}`);
  for (const room of page.rooms) {
    try {
      await synapse(m, "POST", `/_synapse/admin/v1/rooms/${enc(room.room_id)}/make_room_admin`, {
        user_id: target,
      });
      done++;
    } catch (error) {
      failed++;
      console.warn(
        `could not make ${target} admin of ${room.name ?? room.room_id}:`,
        (error as Error).message,
      );
    }
  }
  if (page.next_batch === undefined) break;
  from = page.next_batch;
}
console.log(`${target} is admin in ${done} room(s)${failed ? `, ${failed} failed` : ""}.`);
console.log(
  "Next: put the new admin's token in MATRIX_ADMIN_TOKEN, restart the API, check the chat,",
);
console.log(`then log out or deactivate ${current}.`);
process.exit(0);
