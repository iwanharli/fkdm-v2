// Early warning for the staff page: the shared counts (packages/db), within the caller's region.
import { spikeSignals } from "@fkdm/db";
import { db } from "./db.ts";

export async function earlyWarning(scope: string | null) {
  return { signals: await spikeSignals(db, scope) };
}
