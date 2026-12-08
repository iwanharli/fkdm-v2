"use client";

import { TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

/** The white card the sign-in forms sit in, with an animated error banner. */
export function AuthCard({
  title,
  description,
  error,
  children,
}: {
  title: string;
  description: ReactNode;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-[2rem] border border-malam/10 bg-white/90 p-7 shadow-[0_30px_80px_-40px_rgba(11,23,54,0.55)] backdrop-blur sm:p-10 dark:border-white/10 dark:bg-night-2/90"
    >
      <h1 className="text-3xl font-extrabold tracking-tight text-malam dark:text-white">{title}</h1>
      <div className="mt-2 text-tinta/60 dark:text-white/60">{description}</div>

      <AnimatePresence>
        {error && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-6 flex items-start gap-3 overflow-hidden rounded-xl border border-ondel/25 bg-ondel/[0.07] px-4 py-3 text-sm font-medium text-ondel-2"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      {children}
    </motion.div>
  );
}

/** Full-width primary submit button with the gold-red underline. */
export const submitClass =
  "group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-malam py-3.5 font-bold text-white shadow-[0_14px_30px_-14px_rgba(11,23,54,0.8)] transition hover:bg-malam-2 disabled:cursor-wait disabled:opacity-80 dark:bg-emas dark:text-malam dark:shadow-[0_14px_30px_-14px_rgba(245,184,46,0.6)] dark:hover:bg-emas-2";
