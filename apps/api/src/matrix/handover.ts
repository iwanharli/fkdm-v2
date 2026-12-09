// Hand the chat over to a new Matrix admin account, before its token replaces the admin token
// (also on Pengaturan › Chat): pnpm --filter @fkdm/api matrix:handover @admin-baru:server
// Run with the OLD admin's token still configured. Safe to run again.
import { handoverRooms } from "./settings.ts";
import { getMatrix } from "./synapse.ts";

const m = await getMatrix();
if (!m) throw new Error("Chat is not configured (Pengaturan › Chat or MATRIX_* in .env)");
const target = process.argv[2]?.toLowerCase();
if (!target || !/^@[a-z0-9._=\-/]+:.+$/.test(target))
  throw new Error("Usage: matrix:handover @user:server (the new admin's Matrix id)");
const r = await handoverRooms(m, target);
console.log(`${target} is admin in ${r.done} room(s)${r.failed ? `, ${r.failed} failed` : ""}.`);
console.log(`Next: switch to the new admin's token, check the chat, then deactivate ${r.current}.`);
process.exit(0);
