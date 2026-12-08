"use client";

import type { Dashboard } from "@fkdm/shared";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CircleCheck,
  CircleX,
  Clock,
  FileText,
  type LucideIcon,
  Siren,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";

const MotionLink = motion.create(Link);

type Tile = {
  key: keyof Dashboard["totals"];
  label: string;
  icon: LucideIcon;
  /** Title band gradient and the large faded icon colour. */
  band: string;
  ghost: string;
  filter: string;
  /** Whether a rise is good news (green) or something to watch (red). */
  upIsGood: boolean;
};

const TILES: Tile[] = [
  {
    key: "total",
    label: "Total laporan",
    icon: FileText,
    band: "from-[#1d4fd7] to-[#3d7bf0]",
    ghost: "text-[#3d7bf0]",
    filter: "",
    upIsGood: true,
  },
  {
    key: "submitted",
    label: "Menunggu tinjauan",
    icon: Clock,
    band: "from-[#ef8a00] to-[#f8b52c]",
    ghost: "text-[#f5a623]",
    filter: "status=submitted",
    upIsGood: false,
  },
  {
    key: "accepted",
    label: "Diterima",
    icon: CircleCheck,
    band: "from-[#0e9f6e] to-[#2fc28a]",
    ghost: "text-[#2fc28a]",
    filter: "status=accepted",
    upIsGood: true,
  },
  {
    key: "rejected",
    label: "Ditolak",
    icon: CircleX,
    band: "from-[#d92d3a] to-[#f2575f]",
    ghost: "text-[#f2575f]",
    filter: "status=rejected",
    upIsGood: false,
  },
  {
    key: "urgentPending",
    label: "Mendesak",
    icon: Siren,
    band: "from-[#7a3fe0] to-[#a06cf5]",
    ghost: "text-[#a06cf5]",
    filter: "status=submitted&urgency=high",
    upIsGood: false,
  },
];

/**
 * Change against the previous equal period, always one line of the same height so the tile
 * never resizes; a new value fades in.
 */
function Change({
  now,
  before,
  upIsGood,
}: {
  now: number;
  before: number | null;
  upIsGood: boolean;
}) {
  let value = "";
  let tone = "text-tinta/60";
  let Icon: LucideIcon | null = null;
  if (before === 0) {
    value = now ? `+${nf.format(now)}` : "0%";
  } else if (before !== null) {
    const pct = Math.round(((now - before) / before) * 100);
    value = `${Math.abs(pct)}%`;
    if (pct !== 0) {
      Icon = pct > 0 ? ArrowUp : ArrowDown;
      tone = pct > 0 === upIsGood ? "text-[#0e8a5f]" : "text-ondel";
    }
  }
  return (
    <motion.p
      key={`${value}-${before === null}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      className="flex h-5 items-center gap-1 truncate text-xs whitespace-nowrap text-tinta/60"
    >
      {before === null ? (
        "Sepanjang waktu"
      ) : (
        <>
          <span className={cn("inline-flex items-center gap-0.5 text-sm font-bold", tone)}>
            {Icon && <Icon className="size-3.5" aria-hidden="true" />}
            {value}
          </span>
          <span className="max-sm:hidden">vs periode sebelumnya</span>
        </>
      )}
    </motion.p>
  );
}

/** Five KPIs; each opens the report list filtered the same way (region and period are global). */
export function KpiTiles({
  totals,
  previous,
}: {
  totals: Dashboard["totals"];
  previous: Dashboard["previous"];
}) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {TILES.map((t, i) => {
        const Icon = t.icon;
        // Region and period are global, so the list opens with the same ones already applied.
        const query = t.filter;
        return (
          <MotionLink
            key={t.key}
            href={`/admin/reports${query ? `?${query}` : ""}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={cn(
              "group relative block overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.08)] ring-1 ring-malam/[0.07] transition hover:-translate-y-0.5 hover:shadow-lg",
              i === 0 && "col-span-2 md:col-span-1",
            )}
          >
            <div
              className={cn(
                "relative flex items-center gap-2.5 bg-gradient-to-r px-4 py-3 text-white",
                t.band,
              )}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20 ring-2 ring-white/40">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-tight font-bold">
                {t.label}
              </span>
              <span className="hidden size-7 shrink-0 items-center justify-center rounded-full bg-white/20 transition group-hover:translate-x-0.5 sm:flex">
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </div>
            <div className="relative px-4 pt-3 pb-4">
              <Icon
                className={cn("absolute right-3 bottom-3 size-14 opacity-15", t.ghost)}
                aria-hidden="true"
              />
              <p className="text-4xl leading-tight font-extrabold text-malam tabular-nums">
                <AnimatedNumber value={totals[t.key]} />
              </p>
              <Change
                now={totals[t.key]}
                before={previous ? previous[t.key] : null}
                upIsGood={t.upIsGood}
              />
            </div>
          </MotionLink>
        );
      })}
    </div>
  );
}
