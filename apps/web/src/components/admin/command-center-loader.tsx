"use client";

import { Check } from "lucide-react";
import { motion } from "motion/react";
import { FkdmLogo } from "@/components/landing/logo";
import { Skyline } from "@/components/landing/skyline";
import { cn } from "@/lib/utils";

export type LoaderStep = { label: string; done: boolean };

/**
 * Full-screen loading of the command center: the FKDM badge inside a sweeping radar, the steps
 * still to finish ticking off one by one, and a thin progress line. Follows the light/dark theme.
 * Without `steps` (the account is still loading) it shows the radar alone.
 */
export function CommandCenterLoader({ steps }: { steps?: LoaderStep[] }) {
  const done = steps?.filter((s) => s.done).length ?? 0;
  const progress = steps?.length ? done / steps.length : 0.08;
  const current = steps?.find((s) => !s.done);
  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label={current ? `Memuat Command Center: ${current.label}` : "Memuat Command Center"}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02, filter: "blur(6px)" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(80rem_50rem_at_50%_35%,#ffffff,#f3ecdc_55%,#e6eefb)] text-malam dark:bg-[radial-gradient(80rem_50rem_at_50%_35%,#1a2c5e,#0b1736_55%,#060d22)]"
    >
      {/* The city along the bottom, day or night. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 opacity-60">
        <Skyline
          id="cc-loader-day"
          day
          className="h-full w-full dark:hidden"
          monasClassName="hidden"
        />
        <Skyline
          id="cc-loader-night"
          className="hidden h-full w-full dark:block"
          monasClassName="hidden"
        />
      </div>

      {/* Radar: pulse rings, a turning sweep, the badge in the middle. */}
      <div className="relative grid size-56 place-items-center">
        {[0, 1, 2].map((n) => (
          <motion.span
            key={n}
            className="absolute inset-0 rounded-full border border-emas/50"
            initial={{ scale: 0.45, opacity: 0.9 }}
            animate={{ scale: 1.15, opacity: 0 }}
            transition={{
              duration: 2.4,
              repeat: Number.POSITIVE_INFINITY,
              delay: n * 0.8,
              ease: "easeOut",
            }}
          />
        ))}
        <span className="absolute inset-6 rounded-full border border-malam/10" />
        <span className="absolute inset-14 rounded-full border border-malam/10" />
        <motion.span
          className="absolute inset-6 rounded-full bg-[conic-gradient(from_0deg,rgba(245,184,46,0.55),rgba(245,184,46,0)_28%,transparent)]"
          animate={{ rotate: 360 }}
          transition={{ duration: 2.6, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
        />
        <span className="relative grid size-24 place-items-center rounded-full bg-[#0b1736] shadow-[0_0_60px_-10px_rgba(245,184,46,0.8)] ring-2 ring-emas/60">
          <FkdmLogo className="h-14" />
        </span>
      </div>

      <div className="relative mt-8 text-center">
        <p className="text-xs font-bold tracking-[0.4em] text-tinta/70">FKDM JAKARTA</p>
        <p className="mt-1 text-2xl font-extrabold tracking-[0.3em] text-malam">COMMAND CENTER</p>
      </div>

      <div className="relative mt-7 w-[min(22rem,80vw)]">
        <div className="h-1 overflow-hidden rounded-full bg-malam/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emas via-[#f97316] to-ondel"
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(progress, 0.08) * 100}%` }}
            transition={{ type: "spring", stiffness: 80, damping: 20 }}
          />
        </div>
        {steps ? (
          <ul className="mt-5 space-y-2">
            {steps.map((s) => (
              <li
                key={s.label}
                className={cn(
                  "flex items-center gap-2.5 text-sm transition-colors",
                  s.done ? "text-malam" : s === current ? "text-malam" : "text-tinta/60",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full ring-1 transition",
                    s.done ? "bg-kelapa text-white ring-kelapa" : "ring-malam/20",
                  )}
                >
                  {s.done ? (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}>
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                    </motion.span>
                  ) : s === current ? (
                    <span className="size-2.5 animate-spin rounded-full border-2 border-emas border-t-transparent" />
                  ) : null}
                </span>
                <span className={cn(s === current && "font-semibold")}>{s.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-center text-sm text-tinta/70">Menyiapkan ruang kendali…</p>
        )}
      </div>
    </motion.div>
  );
}
