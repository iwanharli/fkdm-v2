import { JOB_QUEUE } from "@fkdm/shared";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { briefAgencies } from "./ai/agency.ts";
import { lastWeekStart, summarizeWeeks } from "./ai/weekly.ts";
import { sendDailySummaries } from "./daily-summary.ts";
import { escalateLateReports } from "./escalate.ts";
import { refreshIssues } from "./issues/run.ts";
import { emailFailedForGood, sendEmailJob } from "./mail/send.ts";
import { pushReady, sendPendingPush } from "./push/send.ts";
import { applySentry, reportError } from "./sentry.ts";
import { notifySpikes } from "./spike-alerts.ts";

// Background jobs from the API (apps/api/src/queue.ts). Later: push, AI summaries, exports.

// Error reports (Pengaturan › Sentry or SENTRY_DSN), checked again every 5 minutes.
await applySentry().catch((e) => console.error("Sentry settings:", e));
setInterval(() => applySentry().catch(() => {}), 5 * 60_000);
const connection = new IORedis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null,
});

const handlers: Record<string, (data: unknown) => Promise<unknown>> = {
  email: sendEmailJob,
  // force: run again from the settings page, rewriting last week's analysis.
  // Agency briefs follow, for the same week (read in the panel only, never sent anywhere).
  "ai-weekly": async (data) => {
    const force = !!(data as { force?: boolean } | undefined)?.force;
    const written = await summarizeWeeks([lastWeekStart()], force);
    return written + (await briefAgencies([lastWeekStart()], { force }));
  },
  // An agency was saved: its brief for last week, with the categories it has now.
  "agency-brief": (data) =>
    briefAgencies([lastWeekStart()], {
      agencyId: (data as { agencyId?: string } | undefined)?.agencyId,
      force: true,
    }),
  "daily-summary": () => sendDailySummaries(),
};
const prefix = process.env.QUEUE_PREFIX ?? "bull";

// Every Monday 06:00 WIB: summaries of the week that just ended (v1 ran at the same time).
await new Queue(JOB_QUEUE, { connection, prefix }).upsertJobScheduler(
  "ai-weekly",
  { pattern: "0 6 * * 1", tz: "Asia/Jakarta" },
  { name: "ai-weekly", opts: { attempts: 3, backoff: { type: "exponential", delay: 60_000 } } },
);

// Every morning 06:30 WIB: yesterday's summary for pemantau.
await new Queue(JOB_QUEUE, { connection, prefix }).upsertJobScheduler(
  "daily-summary",
  { pattern: "30 6 * * *", tz: "Asia/Jakarta" },
  { name: "daily-summary", opts: { attempts: 2, backoff: { type: "exponential", delay: 60_000 } } },
);

const worker = new Worker(
  JOB_QUEUE,
  async (job) => {
    const handle = handlers[job.name];
    if (!handle) throw new Error(`Unknown job "${job.name}"`);
    return handle(job.data);
  },
  { connection, prefix, concurrency: 5 },
);

worker.on("ready", () => console.log(`Worker listening on queue "${JOB_QUEUE}"`));
worker.on("completed", (job) => console.log(`job ${job.name} #${job.id} done`));
worker.on("failed", (job, err) => {
  console.error(`job ${job?.name} #${job?.id} failed (attempt ${job?.attemptsMade})`, err.message);
  // Reported once, when the job has no retries left.
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) reportError(err, `job:${job.name}`);
  // Out of retries: record it, so staff can see which emails never arrived.
  if (job?.name === "email" && job.attemptsMade >= (job.opts.attempts ?? 1))
    emailFailedForGood(job.data, err.message).catch((e) => console.error("recording failure", e));
});

/** Runs `task` every `ms` in this (single) worker process, never two rounds at once. */
function every(ms: number, name: string, task: () => Promise<number>) {
  let running = false;
  return setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const done = await task();
      if (done) console.log(`${name}: ${done}`);
    } catch (error) {
      console.error(`${name} round failed`, (error as Error).message);
      reportError(error, name);
    } finally {
      running = false;
    }
  }, ms);
}

// Plain timers rather than queue schedules: no queue entries every few seconds.
const timers = [
  every(5 * 60_000, "escalated", escalateLateReports),
  every(60 * 60_000, "spike alerts", notifySpikes),
  // Issues: new reports join (or start) an issue, grown issues are named again.
  every(3 * 60 * 60_000, "issues", refreshIssues),
];
// And once shortly after start, so a deploy brings them up to date.
setTimeout(
  () =>
    refreshIssues()
      .then((n) => n && console.log(`issues: ${n}`))
      .catch((e) => reportError(e, "issues")),
  60_000,
);
if (pushReady) timers.push(every(15_000, "push sent", sendPendingPush));
else console.log("push: VAPID keys not set, browser push is off");

// Finish the jobs in hand before exiting on deploy/restart.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    for (const t of timers) clearInterval(t);
    await worker.close();
    process.exit(0);
  });
}
