// Chat notifications for everyone who already has a chat account, not only those who have
// opened the FKDM chat panel since (that registers the pusher too). Safe to run again: the
// pusher of each person is replaced, not added. pnpm --filter @fkdm/api matrix:pushers
import { schema } from "@fkdm/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db.ts";
import { userToken } from "./chat.ts";
import { registerPusher } from "./push.ts";
import { codeFromMxid } from "./rooms.ts";
import { getMatrix, synapse } from "./synapse.ts";

const m = await getMatrix();
if (!m) throw new Error("Chat is not configured (Pengaturan › Chat or MATRIX_* in .env)");

// Every active chat account on the homeserver.
const ids: string[] = [];
let from: string | undefined = "0";
while (from !== undefined) {
  const page: { users: { name: string }[]; next_token?: string } = await synapse(
    m,
    "GET",
    `/_synapse/admin/v2/users?from=${from}&limit=500&guests=false&deactivated=false`,
  );
  ids.push(...page.users.map((u) => u.name));
  from = page.next_token;
}

// Matched to active FKDM accounts by member code.
const codes = ids.map((id) => codeFromMxid(id, m.serverName)).filter((c): c is string => !!c);
const users = codes.length
  ? await db
      .select({ id: schema.users.id, code: sql<string>`lower(${schema.users.code})` })
      .from(schema.users)
      .where(
        and(
          eq(schema.users.status, "active"),
          isNull(schema.users.deletedAt),
          sql`lower(${schema.users.code}) in ${codes}`,
        ),
      )
  : [];
const byCode = new Map(users.map((u) => [u.code, u.id]));

const YEAR = 365 * 86_400_000;
let done = 0;
let failed = 0;
for (const id of ids) {
  const userId = byCode.get(codeFromMxid(id, m.serverName) ?? "");
  if (!userId) continue;
  try {
    // A token for the pusher only; the panel registers again with its own session token.
    await registerPusher(m, await userToken(m, id, YEAR), userId);
    done++;
  } catch (error) {
    failed++;
    console.error("pusher failed", id, (error as Error).message);
  }
  if ((done + failed) % 100 === 0) console.log(`  ${done + failed} akun…`);
}
console.log(
  `${ids.length} akun chat, ${byCode.size} cocok dengan akun FKDM aktif: ${done} didaftarkan${failed ? `, ${failed} gagal` : ""}.`,
);
process.exit(0);
