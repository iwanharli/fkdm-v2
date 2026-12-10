// Hands work to the worker (apps/worker) through Redis. Lazily connected, so tests and scripts
// that never send a job do not need Redis.
import { type EmailJob, emailJob, JOB_QUEUE } from "@fkdm/shared";
import { Queue } from "bullmq";
import IORedis from "ioredis";

let queue: Queue | undefined;

function getQueue() {
  queue ??= new Queue(JOB_QUEUE, {
    connection: new IORedis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
      maxRetriesPerRequest: null,
    }),
    // A separate prefix keeps test runs from reaching a developer's running worker.
    prefix: process.env.QUEUE_PREFIX ?? "bull",
  });
  return queue;
}

/** Queues an email; the worker retries with backoff if the mail server is down. */
export async function sendEmail(job: EmailJob) {
  await getQueue().add("email", emailJob.parse(job), {
    attempts: 6,
    backoff: { type: "exponential", delay: 30_000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  });
}

/** Rewrites last week's analysis for every scope (worker job "ai-weekly"). */
export async function queueAiWeekly() {
  await getQueue().add("ai-weekly", { force: true }, { attempts: 2, removeOnComplete: 100 });
}

/** Writes last week's brief of one agency after it was saved (worker job "agency-brief"). */
export async function queueAgencyBriefs(agencyId?: string) {
  await getQueue().add("agency-brief", { agencyId }, { attempts: 2, removeOnComplete: 100 });
}
