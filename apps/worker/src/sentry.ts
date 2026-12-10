// Error reports to Sentry for background jobs, from the same settings as the API
// (Pengaturan sistem › Sentry, or SENTRY_DSN). Re-read every few minutes, so a change applies
// without restarting the worker.
import { loadSentrySettings, sentryOf } from "@fkdm/db";
import * as Sentry from "@sentry/node";
import { db } from "./db.ts";

let active: string | null = null;

export async function applySentry() {
  const config = sentryOf(await loadSentrySettings(db));
  const key = config ? `${config.dsn}|${config.environment}` : null;
  if (key === active) return;
  await Sentry.getClient()?.close(2000);
  if (config)
    Sentry.init({
      dsn: config.dsn,
      environment: config.environment,
      serverName: "fkdm-worker",
      sendDefaultPii: false,
      tracesSampleRate: 0,
    });
  active = key;
}

export function reportError(error: unknown, where: string) {
  if (active) Sentry.captureException(error, { tags: { where } });
}
