"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { FkdmLogo } from "@/components/landing/logo";
import { KawungPattern } from "@/components/landing/ornaments";

type SplashInfo = { name: string; staff: boolean };
type Splash = {
  /**
   * Cover the screen right after signing in. Resolves once the splash is opaque: navigate only
   * then, or the next page shows through while it fades in.
   */
  show: (info: SplashInfo) => Promise<void>;
  /** Called by the destination shell once the account is loaded; the splash then fades out. */
  ready: () => void;
};

const Context = createContext<Splash>({ show: async () => {}, ready: () => {} });
export const useSplash = () => useContext(Context);

// Long enough to read the greeting, short enough not to feel like waiting.
const MIN_MS = 450;
// Never trap anyone behind the splash if the next page fails to report ready.
const MAX_MS = 8000;
const FADE_IN_S = 0.25;

/**
 * Welcome screen between signing in and the first page. It lives above the routes, so it stays
 * on screen while the login page is swapped for the panel or the pelapor pages.
 */
export function SplashProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<SplashInfo | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [minDone, setMinDone] = useState(false);

  useEffect(() => {
    if (!info) return;
    const min = setTimeout(() => setMinDone(true), MIN_MS);
    const max = setTimeout(() => setInfo(null), MAX_MS);
    return () => {
      clearTimeout(min);
      clearTimeout(max);
    };
  }, [info]);

  const value = useMemo<Splash>(
    () => ({
      show: (next) => {
        setLoaded(false);
        setMinDone(false);
        setInfo(next);
        return new Promise((resolve) => setTimeout(resolve, FADE_IN_S * 1000 + 50));
      },
      ready: () => setLoaded(true),
    }),
    [],
  );

  return (
    <Context.Provider value={value}>
      {children}
      <AnimatePresence>
        {info && (
          <SplashScreen
            key="splash"
            info={info}
            done={loaded && minDone}
            onFinished={() => setInfo(null)}
          />
        )}
      </AnimatePresence>
    </Context.Provider>
  );
}

function SplashScreen({
  info,
  done,
  onFinished,
}: {
  info: SplashInfo;
  done: boolean;
  onFinished: () => void;
}) {
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: delay * 0.5, duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
  });
  return (
    <motion.div
      role="status"
      aria-live="polite"
      // Follows the theme (theme-scope): a dark screen between two light pages flashes.
      className="theme-scope fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#f6f1e6] text-[#0b1736] dark:bg-[#0b1736] dark:text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: FADE_IN_S, ease: "easeOut" } }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <KawungPattern id="kawung-splash" className="text-[#0b1736]/[0.04] dark:text-white/[0.035]" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emas/[0.12] blur-3xl dark:bg-emas/[0.09]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#efe6d3]/80 to-transparent dark:from-malam-2/80" />

      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="relative flex size-36 items-center justify-center">
          {[0, 1].map((i) => (
            <motion.span
              key={i}
              aria-hidden="true"
              className="absolute inset-4 rounded-full ring-1 ring-emas/60"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: [0.8, 1.5], opacity: [0.6, 0] }}
              transition={{
                delay: 0.5 + i * 0.9,
                duration: 1.8,
                repeat: Number.POSITIVE_INFINITY,
                ease: "easeOut",
              }}
            />
          ))}
          <motion.div
            initial={{ opacity: 0, scale: 0.7, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
          >
            <FkdmLogo preload className="h-24" />
          </motion.div>
        </div>

        <motion.p
          {...rise(0.25)}
          className="mt-4 text-xs font-bold tracking-[0.3em] text-[#b07a00] uppercase dark:text-emas"
        >
          FKDM Jakarta
        </motion.p>
        <motion.p {...rise(0.4)} className="mt-4 text-sm text-[#0b1736]/65 dark:text-white/60">
          Selamat datang,
        </motion.p>
        <motion.h2
          {...rise(0.5)}
          className="mt-1 max-w-[20ch] truncate text-2xl font-extrabold tracking-tight sm:max-w-md sm:text-3xl"
        >
          {info.name}
        </motion.h2>

        <motion.div {...rise(0.65)} className="mt-8 w-56">
          <div className="h-1 overflow-hidden rounded-full bg-[#0b1736]/10 dark:bg-white/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-emas via-emas-2 to-ondel"
              initial={{ width: "0%" }}
              animate={{ width: done ? "100%" : "85%" }}
              transition={
                done
                  ? { duration: 0.35, ease: "easeOut" }
                  : { duration: 2.4, ease: [0.1, 0.7, 0.3, 1] }
              }
              onAnimationComplete={() => done && onFinished()}
            />
          </div>
          <p className="mt-3 text-xs text-[#0b1736]/65 dark:text-white/65">
            {info.staff ? "Menyiapkan panel petugas" : "Menyiapkan halaman Anda"}
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}
