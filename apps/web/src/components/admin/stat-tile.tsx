"use client";

import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { cn } from "@/lib/utils";

/** Icon tile gradients, one per meaning, the same on every page. */
export const TONE = {
  blue: "from-[#1d4fd7] to-[#3d7bf0]",
  green: "from-[#0e9f6e] to-[#2fc28a]",
  red: "from-[#d92d3a] to-[#f2575f]",
  violet: "from-[#7a3fe0] to-[#a06cf5]",
  amber: "from-[#ef8a00] to-[#f8b52c]",
  slate: "from-[#5b6478] to-[#8a93a6]",
} as const;

/**
 * A headline number: gradient icon tile and label, the number (counting up), an optional change
 * beside it and a one-line note; the icon also sits large and faint in the corner.
 */
export function StatTile({
  label,
  icon: Icon,
  tone,
  value,
  text,
  change,
  note,
  index = 0,
  className,
}: {
  label: string;
  icon: LucideIcon;
  tone: keyof typeof TONE;
  /** undefined while loading (shows "-"). */
  value?: number;
  /** Shown instead of the number, e.g. "4 jam". */
  text?: string;
  change?: ReactNode;
  note?: ReactNode;
  /** Position in its row, for the staggered entrance. */
  index?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "group relative overflow-hidden rounded-3xl bg-white p-5 shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07] transition hover:-translate-y-0.5",
        className,
      )}
    >
      <Icon
        className="absolute -right-3 -bottom-3 size-20 text-malam/[0.04] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6"
        aria-hidden="true"
      />
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm",
            TONE[tone],
          )}
        >
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        <p className="truncate text-sm font-bold text-tinta/75">{label}</p>
      </div>
      <p className="mt-3 flex items-baseline gap-2 text-3xl font-extrabold tracking-tight text-malam tabular-nums">
        {text ?? (value === undefined ? "-" : <AnimatedNumber value={value} />)}
        {change}
      </p>
      <p className="mt-1 h-4 truncate text-xs text-tinta/65">{note}</p>
    </motion.div>
  );
}
