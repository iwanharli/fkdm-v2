"use client";

import { ArrowLeft, LogIn, RotateCw } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Skyline } from "@/components/landing/skyline";
import { describeError, type ErrorKind } from "@/lib/errors";
import { rememberNext } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { ErrorMascot, type MascotKind } from "./error-mascot";
import { Spinner } from "./form";

/** A lighter line under the title, so a dead end feels less like one. */
const QUIP: Record<ErrorKind, string> = {
  offline: "Sinyalnya sedang jalan-jalan sebentar.",
  unreachable: "Servernya sedang tarik napas sebentar.",
  unauthorized: "Demi keamanan, sesi ditutup setelah lama tidak dipakai.",
  forbidden: "Pintu ini khusus untuk peran atau wilayah tertentu.",
  notFound: "Sudah dicari ke seluruh Jakarta, tetap tidak ketemu.",
  server: "Ada yang tersandung di dalam sistem.",
};

/** Seconds before the next automatic retry: 15, 30, then every 60. */
const nextDelay = (attempt: number) => Math.min(60, 15 * 2 ** attempt);

/**
 * Why something could not be loaded and what to do next: retry (also automatic, with a
 * countdown, and when the connection comes back), sign in again, or nothing to do for missing
 * or forbidden data. Full size it fills the content area with a small animated mascot.
 */
export function ErrorState({
  error,
  onRetry,
  compact = false,
  className,
  title,
  message,
  back,
}: {
  error: unknown;
  onRetry?: () => unknown;
  /** Page-specific wording, e.g. "Laporan tidak ditemukan". */
  title?: string;
  message?: string;
  /** Where "Kembali" goes; without it, back in history (not found / no access only). */
  back?: { href: string; label: string };
  /** Inside a small card or dialog instead of filling the content area. */
  compact?: boolean;
  className?: string;
}) {
  const info = { ...describeError(error), ...(title && { title }), ...(message && { message }) };
  const [retrying, setRetrying] = useState(false);
  const canRetry = info.retry && !!onRetry;
  // Automatic retries for a server that is away; offline waits for the "online" event instead.
  const auto = canRetry && !compact && (info.kind === "unreachable" || info.kind === "server");
  const attempt = useRef(0);
  const [left, setLeft] = useState(() => nextDelay(0));

  const retry = async () => {
    if (!onRetry || retrying) return;
    setRetrying(true);
    await Promise.resolve(onRetry()).catch(() => {});
    setRetrying(false);
    attempt.current += 1;
    setLeft(nextDelay(attempt.current));
  };

  useEffect(() => {
    if (!onRetry || !info.retry) return;
    const back = () => void retry();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: ticks once a second while waiting
  useEffect(() => {
    if (!auto || retrying) return;
    if (left <= 0) {
      void retry();
      return;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [auto, retrying, left]);

  const action =
    info.kind === "unauthorized" ? (
      <Link
        href="/login"
        onClick={() => rememberNext(window.location.pathname)}
        className="inline-flex items-center gap-2 rounded-xl bg-malam px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_-10px_rgba(11,23,54,0.7)] transition hover:-translate-y-0.5 hover:bg-malam-2"
      >
        <LogIn className="size-4" aria-hidden="true" /> Masuk lagi
      </Link>
    ) : canRetry ? (
      <button
        type="button"
        onClick={retry}
        disabled={retrying}
        className={cn(
          "inline-flex items-center gap-2 rounded-xl text-sm font-bold transition disabled:opacity-70",
          compact
            ? "px-4 py-2 text-malam ring-1 ring-malam/15 hover:bg-malam/5"
            : "bg-malam px-5 py-2.5 text-white shadow-[0_8px_20px_-10px_rgba(11,23,54,0.7)] hover:-translate-y-0.5 hover:bg-malam-2",
        )}
      >
        {retrying ? (
          <Spinner className="size-4" />
        ) : (
          <RotateCw className="size-4" aria-hidden="true" />
        )}
        {retrying ? "Mencoba…" : "Coba lagi"}
      </button>
    ) : null;

  if (compact)
    return (
      <div
        role="alert"
        className={cn("flex flex-col items-center justify-center gap-2 px-4 py-8 text-center", className)}
      >
        <ErrorMascot kind={info.kind} className="size-20" />
        <div>
          <p className="font-extrabold text-malam">{info.title}</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-tinta/70">
            {info.message}
          </p>
        </div>
        {action && <div className="mt-1">{action}</div>}
      </div>
    );

  return (
    <StateScreen
      mascot={info.kind}
      quip={QUIP[info.kind]}
      title={info.title}
      message={info.message}
      className={className}
    >
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {action}
        {back ? (
          <Link
            href={back.href}
            className="inline-flex items-center gap-2 rounded-xl bg-malam px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_-10px_rgba(11,23,54,0.7)] transition hover:-translate-y-0.5 hover:bg-malam-2"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> {back.label}
          </Link>
        ) : (
          (info.kind === "notFound" || info.kind === "forbidden") && (
            <button
              type="button"
              onClick={() => history.back()}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-malam ring-1 ring-malam/15 transition hover:bg-malam/5"
            >
              <ArrowLeft className="size-4" aria-hidden="true" /> Kembali
            </button>
          )
        )}
      </div>
      {auto && !retrying && (
        <p className="flex items-center gap-2 text-xs font-semibold text-tinta/65">
          <Countdown left={left} total={nextDelay(attempt.current)} />
          Mencoba lagi otomatis dalam {left} detik
        </p>
      )}
      {info.kind === "offline" && (
        <p className="text-xs font-semibold text-tinta/65">
          Halaman dimuat ulang sendiri begitu koneksi kembali.
        </p>
      )}
    </StateScreen>
  );
}

/**
 * A full-size state screen: the mascot over a soft sky with drifting dots and the city, a light
 * line, the title, the message, then `children` (buttons, notes). Shared by error and
 * maintenance screens.
 */
export function StateScreen({
  mascot,
  quip,
  title,
  message,
  children,
  className,
  role = "alert",
}: {
  mascot: MascotKind;
  quip: string;
  title: string;
  message: ReactNode;
  children?: ReactNode;
  className?: string;
  role?: "alert" | "status";
}) {
  return (
    <div
      role={role}
      className={cn(
        "relative isolate flex min-h-[min(40rem,calc(100dvh-var(--topbar-h,0px)-4rem))] w-full flex-col items-center justify-center overflow-hidden rounded-3xl bg-white px-6 pt-10 pb-28 text-center ring-1 ring-malam/[0.07] sm:pb-36",
        className,
      )}
    >
      {/* Soft sky: a gold glow behind the mascot, a few drifting dots, the city at the bottom. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(32rem_22rem_at_50%_32%,rgb(245_184_46/0.18),transparent_70%),radial-gradient(24rem_16rem_at_85%_90%,rgb(61_123_240/0.10),transparent_70%)]"
      />
      {[
        "top-[14%] left-[12%] size-2 bg-emas/50",
        "top-[24%] right-[16%] size-3 bg-[#7cc4ff]/50",
        "top-[48%] left-[20%] size-1.5 bg-ondel/40",
        "top-[38%] right-[26%] size-2 bg-emas/40",
      ].map((c, i) => (
        <span
          key={c}
          aria-hidden="true"
          className={cn("pointer-events-none absolute -z-10 animate-float rounded-full", c)}
          style={{ animationDelay: `${i * 1.3}s` }}
        />
      ))}
      <Skyline
        id="error-city"
        day
        monasClassName="hidden"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-28 w-full opacity-35 sm:h-36"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.7, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
      >
        <ErrorMascot kind={mascot} className="size-44 sm:size-52" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="mt-4 max-w-lg"
      >
        <p className="text-sm font-bold text-[#b07a00]">{quip}</p>
        <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
          {title}
        </h2>
        <div className="mt-2 text-[15px] leading-relaxed text-tinta/75">{message}</div>
      </motion.div>

      {children && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 flex flex-col items-center gap-3"
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

/** A small ring that empties until the next automatic retry. */
function Countdown({ left, total }: { left: number; total: number }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 18 18" className="size-4 -rotate-90" aria-hidden="true">
      <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke="#f5b82e"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - left / total)}
        className="transition-[stroke-dashoffset] duration-1000 ease-linear"
      />
    </svg>
  );
}
