"use client";

import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { useState } from "react";

const RADIUS = 22;

/** Floating button that shows scroll progress as a gold ring and returns to the top. */
export function ScrollToTop() {
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => setVisible(y > 600));

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          aria-label="Kembali ke atas"
          onClick={() => window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" })}
          className="group fixed right-5 bottom-5 z-50 size-14 rounded-full bg-malam text-emas shadow-[0_12px_30px_-8px_rgba(11,23,54,0.7)] ring-1 ring-white/10 outline-none focus-visible:ring-2 focus-visible:ring-emas sm:right-8 sm:bottom-8"
          initial={{ opacity: 0, scale: 0.6, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 20 }}
          whileHover={{ y: -4 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 380, damping: 26 }}
        >
          {/* Progress ring */}
          <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle
              cx="28"
              cy="28"
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.15"
              strokeWidth="3"
            />
            <motion.circle
              cx="28"
              cy="28"
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              style={{ pathLength: progress }}
            />
          </svg>
          {/* Arrow with a small Monas flame on top */}
          <svg
            viewBox="0 0 24 24"
            className="relative mx-auto size-6 transition-transform duration-300 group-hover:-translate-y-0.5"
            aria-hidden="true"
          >
            <path
              d="M12 .8c-2.3 1.7-2.7 3.7 0 5.7 2.7-2 2.3-4 0-5.7Z"
              fill="var(--color-ondel)"
              className="origin-bottom animate-flame [transform-box:fill-box]"
            />
            <path
              d="M12 21V9M6.5 14.5 12 9l5.5 5.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
