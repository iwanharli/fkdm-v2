"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState } from "react";
import { SentryBrowser } from "@/components/sentry-browser";
import { SplashProvider } from "@/components/splash";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { isFinalError } from "@/lib/errors";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Sign-in, access and missing data will not change on a retry; network hiccups may.
          queries: { retry: (count, error) => !isFinalError(error) && count < 2 },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      {/* Honour the OS "reduce motion" setting in every motion component. */}
      <MotionConfig reducedMotion="user">
        <OfflineBanner />
        <SentryBrowser />
        <SplashProvider>{children}</SplashProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
