"use client";

import { useEffect } from "react";
import { useSignInOptions } from "@/lib/use-google";

let started = false;

/**
 * Browser error reports to Sentry, once the superadmin set a project (Pengaturan sistem ›
 * Turnstile & Sentry). Loaded only then, so pages without it carry no Sentry code. No personal
 * data, no session replay, no performance tracing.
 */
export function SentryBrowser() {
  const sentry = useSignInOptions().data?.sentry;
  useEffect(() => {
    if (!sentry || started) return;
    started = true;
    import("@sentry/nextjs").then((Sentry) =>
      Sentry.init({
        dsn: sentry.dsn,
        environment: sentry.environment,
        tracesSampleRate: 0,
      }),
    );
  }, [sentry]);
  return null;
}

/** Reports an error shown by an error boundary (no-op until Sentry has started). */
export function reportBoundaryError(error: unknown) {
  if (started) import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
}
