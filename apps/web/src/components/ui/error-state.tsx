"use client";

import { LockKeyhole, LogIn, RotateCw, SearchX, ServerCrash, TriangleAlert, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { describeError, type ErrorKind } from "@/lib/errors";
import { rememberNext } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { Spinner } from "./form";

const ICON: Record<ErrorKind, typeof WifiOff> = {
  offline: WifiOff,
  unreachable: ServerCrash,
  unauthorized: LogIn,
  forbidden: LockKeyhole,
  notFound: SearchX,
  server: TriangleAlert,
};

/**
 * Why something could not be loaded and what to do next: retry (also automatic when the
 * connection comes back), sign in again, or nothing to do for missing or forbidden data.
 */
export function ErrorState({
  error,
  onRetry,
  compact = false,
  className,
}: {
  error: unknown;
  onRetry?: () => unknown;
  /** Inside a small card or dialog instead of filling the content area. */
  compact?: boolean;
  className?: string;
}) {
  const info = describeError(error);
  const Icon = ICON[info.kind];
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    if (!onRetry) return;
    setRetrying(true);
    await Promise.resolve(onRetry()).catch(() => {});
    setRetrying(false);
  };

  useEffect(() => {
    if (!onRetry || !info.retry) return;
    const back = () => void retry();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  });

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-2 px-4 py-8" : "min-h-64 gap-3 rounded-2xl bg-white px-6 py-12 ring-1 ring-malam/[0.07]",
        className,
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-2xl",
          compact ? "size-10" : "size-14",
          info.kind === "forbidden" || info.kind === "notFound" ? "bg-malam/[0.06] text-malam/60" : "bg-ondel/10 text-ondel",
        )}
      >
        <Icon className={compact ? "size-5" : "size-7"} aria-hidden="true" />
      </span>
      <div>
        <p className={cn("font-extrabold text-malam", !compact && "text-lg")}>{info.title}</p>
        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-tinta/70">{info.message}</p>
      </div>
      {info.kind === "unauthorized" ? (
        <Link
          href="/login"
          onClick={() => rememberNext(window.location.pathname)}
          className="mt-1 inline-flex items-center gap-2 rounded-xl bg-malam px-4 py-2 text-sm font-bold text-white hover:bg-malam-2"
        >
          <LogIn className="size-4" aria-hidden="true" /> Masuk lagi
        </Link>
      ) : (
        info.retry &&
        onRetry && (
          <button
            type="button"
            onClick={retry}
            disabled={retrying}
            className="mt-1 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-malam ring-1 ring-malam/15 transition hover:bg-malam/5 disabled:opacity-60"
          >
            {retrying ? <Spinner className="size-4" /> : <RotateCw className="size-4" aria-hidden="true" />}
            Muat ulang
          </button>
        )
      )}
    </div>
  );
}
