// pnpm --filter @fkdm/worker ai:weekly [--weeks 8] [--force]
// Writes summaries and agency briefs for the last N full weeks (default 1). Without --force,
// AI-written ones are kept.
import { briefAgencies } from "./agency.ts";
import { lastWeekStart, summarizeWeeks } from "./weekly.ts";

const args = process.argv.slice(2);
const weeks = Math.min(52, Math.max(1, Number(args[args.indexOf("--weeks") + 1]) || 1));
const force = args.includes("--force");
const latest = lastWeekStart();
const starts = Array.from({ length: weeks }, (_, i) => {
  const d = new Date(`${latest}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7 * i);
  return d.toISOString().slice(0, 10);
});
const written = await summarizeWeeks(starts, force);
const briefs = await briefAgencies(starts, { force });
console.log(`${written} summary(ies) and ${briefs} agency brief(s) written for ${weeks} week(s)`);
process.exit(0);
