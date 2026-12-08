import { JOB_QUEUE } from "@fkdm/shared";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { lastWeekStart, summarizeWeeks } from "./ai/weekly.ts";
import { emailFailedForGood, sendEmailJob } from "./mail/send.ts";
import { pushReady, sendPendingPush } from "./push/send.ts";

// Background jobs from the API (apps/api/src/queue.ts). Later: push, AI summaries, exports.
const connection = new IORedis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null,
});

const handlers: Record<string, (data: unknown) => Promise<unknown>> = {
  email: sendEmailJob,
  "ai-weekly": () => summarizeWeeks([lastWeekStart()]),
};
const prefix = process.env.QUEUE_PREFIX ?? "bull";

// Every Monday 06:00 WIB: summaries of the week that just ended (v1 ran at the same time).
await new Queue(JOB_QUEUE, { connection, prefix }).upsertJobScheduler(
  "ai-weekly",
  { pattern: "0 6 * * 1", tz: "Asia/Jakarta" },
  { name: "ai-weekly", opts: { attempts: 3, backoff: { type: "exponential", delay: 60_000 } } },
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
  // Out of retries: record it, so staff can see which emails never arrived.
  if (job?.name === "email" && job.attemptsMade >= (job.opts.attempts ?? 1))
    emailFailedForGood(job.data, err.message).catch((e) => console.error("recording failure", e));
});

// Browser push every 15 s. A plain timer (one worker process): no queue entries every 15 s.
let pushing = false;
const pushTimer = pushReady
  ? setInterval(async () => {
      if (pushing) return;
      pushing = true;
      try {
        const sent = await sendPendingPush();
        if (sent) console.log(`push: ${sent} sent`);
      } catch (error) {
        console.error("push round failed", (error as Error).message);
      } finally {
        pushing = false;
      }
    }, 15_000)
  : null;
if (!pushReady) console.log("push: VAPID keys not set, browser push is off");

// Finish the jobs in hand before exiting on deploy/restart.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    if (pushTimer) clearInterval(pushTimer);
    await worker.close();
    process.exit(0);
  });
}
