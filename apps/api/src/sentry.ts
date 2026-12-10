// Error reports to Sentry, from Pengaturan sistem › Sentry (or SENTRY_DSN). Only unexpected
// errors (crashes, 5xx) are sent, without request bodies or personal data. A save re-applies.
import { loadSentrySettings, sentryOf } from "@fkdm/db";
import * as Sentry from "@sentry/node";
import { db } from "./db.ts";

let active: string | null = null;

/** Starts (or stops, or switches) reporting to the project in the settings. */
export async function applySentry() {
  const config = sentryOf(await loadSentrySettings(db));
  const key = config ? `${config.dsn}|${config.environment}` : null;
  if (key === active) return config;
  await Sentry.getClient()?.close(2000);
  if (config)
    Sentry.init({
      dsn: config.dsn,
      environment: config.environment,
      serverName: "fkdm-api",
      sendDefaultPii: false,
      tracesSampleRate: 0,
    });
  active = key;
  return config;
}

/** Reports an unexpected error (no-op when Sentry is off). */
export function reportError(error: unknown, where?: string) {
  if (!active) return;
  Sentry.captureException(error, where ? { tags: { where } } : undefined);
}

/** A test event to see the project receives reports; returns its id. */
export async function sentryTestEvent() {
  if (!active) return null;
  const id = Sentry.captureMessage("Uji Sentry dari Pengaturan sistem FKDM", "info");
  await Sentry.flush(5000);
  return id;
}
