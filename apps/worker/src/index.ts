import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

// Background jobs: email, push, AI summaries, PDF/Excel export, thumbnails.
const connection = new IORedis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null,
});

export const QUEUE = "default";
export const queue = new Queue(QUEUE, { connection });

const worker = new Worker(
  QUEUE,
  async (job) => {
    console.log(`job ${job.name} #${job.id}`, job.data);
  },
  { connection },
);

worker.on("ready", () => console.log(`Worker listening on queue "${QUEUE}"`));
worker.on("failed", (job, err) => console.error(`job ${job?.name} #${job?.id} failed`, err));
