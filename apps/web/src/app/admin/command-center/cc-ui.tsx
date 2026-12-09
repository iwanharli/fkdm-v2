"use client";

// Building blocks of the command center: panels, the alertness gauge and scale, small charts.

import { ALERT_LEVELS, type AlertLevel } from "@fkdm/shared";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Frosted panel over the map; night glass in the dark theme (see .bg-white/85 in globals.css). */
export const GLASS =
  "rounded-2xl bg-white/85 shadow-[0_24px_60px_-28px_rgba(11,23,54,0.55)] ring-1 ring-malam/10 backdrop-blur-xl backdrop-saturate-150";

/** A card inside a panel. */
export const WELL = "rounded-xl bg-malam/[0.035] ring-1 ring-malam/[0.07]";

export const LEVEL_STYLE: Record<
  AlertLevel,
  { label: string; color: string; text: string; pill: string }
> = {
  normal: {
    label: "Normal",
    color: "#22a06b",
    text: "text-[#1d6b4c]",
    pill: "bg-kelapa/12 text-[#1d6b4c] ring-kelapa/30",
  },
  waspada: {
    label: "Waspada",
    color: "#f5b82e",
    text: "text-[#8a5a00]",
    pill: "bg-emas/15 text-[#8a5a00] ring-emas/40",
  },
  siaga: {
    label: "Siaga",
    color: "#f97316",
    text: "text-[#c2410c] dark:text-[#fb923c]",
    pill: "bg-[#f97316]/12 text-[#c2410c] ring-[#f97316]/35 dark:text-[#fb923c]",
  },
  awas: {
    label: "Awas",
    color: "#dc2626",
    text: "text-ondel",
    pill: "bg-ondel/12 text-ondel ring-ondel/35",
  },
};

export function Panel({
  icon: Icon,
  title,
  tone,
  aside,
  className,
  bodyClassName,
  children,
  label,
}: {
  icon: LucideIcon;
  title: string;
  /** Icon tile colours. */
  tone: string;
  aside?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
  /** Accessible name when the title alone is not enough. */
  label?: string;
}) {
  return (
    <section aria-label={label ?? title} className={cn(GLASS, "flex min-h-0 flex-col", className)}>
      <header className="flex items-center gap-2.5 px-4 pt-3.5 pb-3">
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", tone)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[13px] font-extrabold tracking-[0.14em] text-malam uppercase">
          {title}
        </h2>
        {aside}
      </header>
      <div className={cn("min-h-0 flex-1 px-4 pb-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-extrabold tracking-[0.08em] uppercase ring-1",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A figure that slides in again when it changes. */
export function Figure({
  value,
  format = nf.format,
}: {
  value: number;
  format?: (n: number) => string;
}) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: "-60%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "60%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className="tabular-nums"
        >
          {format(value)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function Lines({ n, className }: { n: number; className?: string }) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {Array.from({ length: n }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder rows
        <div key={i} className="skeleton h-9 w-full" />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- gauge */

const START = 135; // degrees, measured clockwise from 3 o'clock; the arc sweeps 270 degrees
const SWEEP = 270;

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  return `M${x1} ${y1}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

/** 0-100 dial: the level bands as a faint track, the score as a lit arc with a glowing tip. */
export function Gauge({ score, level }: { score: number; level: AlertLevel }) {
  const style = LEVEL_STYLE[level];
  const cx = 110;
  const cy = 110;
  const r = 84;
  const at = START + (Math.min(Math.max(score, 0), 100) / 100) * SWEEP;
  const [tx, ty] = polar(cx, cy, r, at);
  return (
    <svg
      viewBox="0 0 220 196"
      className="w-full max-w-[200px]"
      role="img"
      aria-label={`Indeks ${score}, ${style.label}`}
    >
      <defs>
        <linearGradient id="cc-gauge" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#22a06b" />
          <stop offset="0.45" stopColor="#f5b82e" />
          <stop offset="0.75" stopColor="#f97316" />
          <stop offset="1" stopColor="#dc2626" />
        </linearGradient>
        <filter id="cc-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      {/* Ticks every 5 points; longer at each level boundary. */}
      {Array.from({ length: 21 }, (_, i) => {
        const v = i * 5;
        const deg = START + (v / 100) * SWEEP;
        const major = ALERT_LEVELS.some((l) => l.from === v) || v === 100;
        const [x1, y1] = polar(cx, cy, r + 12, deg);
        const [x2, y2] = polar(cx, cy, r + (major ? 22 : 17), deg);
        return (
          <line
            key={v}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="currentColor"
            strokeWidth={major ? 2 : 1}
            className={major ? "text-malam/45" : "text-malam/20"}
          />
        );
      })}
      {ALERT_LEVELS.map((l, i) => {
        const to = ALERT_LEVELS[i + 1]?.from ?? 100;
        return (
          <path
            key={l.level}
            d={arc(
              cx,
              cy,
              r,
              START + (l.from / 100) * SWEEP + 1.2,
              START + (to / 100) * SWEEP - 1.2,
            )}
            fill="none"
            stroke={LEVEL_STYLE[l.level].color}
            strokeOpacity="0.16"
            strokeWidth="14"
            strokeLinecap="round"
          />
        );
      })}
      {score > 0 && (
        <motion.path
          d={arc(cx, cy, r, START, at)}
          fill="none"
          stroke="url(#cc-gauge)"
          strokeWidth="14"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      )}
      <circle cx={tx} cy={ty} r="14" fill={style.color} opacity="0.55" filter="url(#cc-glow)" />
      <circle cx={tx} cy={ty} r="8" fill="var(--chart-gap)" stroke={style.color} strokeWidth="4" />
      <text
        x={cx}
        y={cy + 6}
        textAnchor="middle"
        className="fill-malam text-[52px] font-extrabold tracking-tight tabular-nums"
      >
        {score}
      </text>
      <text
        x={cx}
        y={cy + 30}
        textAnchor="middle"
        className="fill-current text-[11px] font-bold tracking-[0.2em] text-tinta/70"
      >
        DARI 100
      </text>
    </svg>
  );
}

/** The 0-100 scale under the map: level bands, labels and the current score. */
export function Scale({ score, level }: { score: number; level: AlertLevel }) {
  return (
    <div className="relative px-1 pt-6 pb-5">
      <div className="absolute inset-x-1 top-0 flex">
        {ALERT_LEVELS.map((l, i) => {
          const to = ALERT_LEVELS[i + 1]?.from ?? 100;
          return (
            <span
              key={l.level}
              style={{ width: `${to - l.from}%` }}
              className="flex items-center gap-1.5 text-xs font-bold text-malam"
            >
              <span
                className="size-2 rounded-full"
                style={{ background: LEVEL_STYLE[l.level].color }}
              />
              {l.label}
            </span>
          );
        })}
      </div>
      <div className="flex h-2 overflow-hidden rounded-full">
        {ALERT_LEVELS.map((l, i) => {
          const to = ALERT_LEVELS[i + 1]?.from ?? 100;
          return (
            <span
              key={l.level}
              style={{ width: `${to - l.from}%`, background: LEVEL_STYLE[l.level].color }}
              className="h-full opacity-70 first:rounded-l-full last:rounded-r-full"
            />
          );
        })}
      </div>
      <motion.div
        className="absolute top-[18px] -translate-x-1/2"
        initial={false}
        animate={{ left: `calc(${score}% * 0.99 + 4px)` }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      >
        <span
          className="block size-5 rounded-full ring-4 ring-white/80"
          style={{
            background: LEVEL_STYLE[level].color,
            boxShadow: `0 0 16px ${LEVEL_STYLE[level].color}`,
          }}
        />
        <span className="absolute top-6 left-1/2 -translate-x-1/2 text-xs font-extrabold whitespace-nowrap text-malam">
          IKW {score}
        </span>
      </motion.div>
    </div>
  );
}

/* ---------------------------------------------------------------- charts */

/** Two series over time: reports received (area) and accepted (line). */
export function TrendChart({
  points,
  labels,
}: {
  points: { count: number; accepted: number }[];
  labels: string[];
}) {
  const W = 340;
  const H = 104;
  const max = Math.max(1, ...points.map((p) => p.count));
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * W : W / 2);
  const y = (v: number) => H - (v / max) * (H - 10) - 2;
  const path = (key: "count" | "accepted") =>
    points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join("");
  const total = path("count");
  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[104px] w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cc-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--chart-ink)" stopOpacity="0.32" />
            <stop offset="1" stopColor="var(--chart-ink)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1="0"
            x2={W}
            y1={H * f}
            y2={H * f}
            stroke="var(--chart-grid)"
            strokeDasharray="3 5"
          />
        ))}
        {points.length > 1 && (
          <>
            <path d={`${total}L${W} ${H}L0 ${H}Z`} fill="url(#cc-area)" />
            <motion.path
              d={total}
              fill="none"
              stroke="var(--chart-ink)"
              strokeWidth="2.2"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1 }}
            />
            <path
              d={path("accepted")}
              fill="none"
              stroke="#f5b82e"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeDasharray="0"
            />
          </>
        )}
      </svg>
      <div className="mt-1.5 flex justify-between text-xs text-tinta/70">
        {labels.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed axis positions
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  );
}

/** Ring of shares with the total in the middle. */
export function Donut({
  parts,
  total,
  caption,
}: {
  parts: { label: string; value: number; color: string }[];
  total: number;
  caption: string;
}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg
      viewBox="0 0 120 120"
      className="size-[124px] shrink-0 -rotate-90"
      role="img"
      aria-label={`${total} ${caption}`}
    >
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="13"
        className="text-malam/[0.07]"
      />
      {total > 0 &&
        parts.map((p) => {
          const len = (p.value / total) * c;
          const seg = (
            <motion.circle
              key={p.label}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={p.color}
              strokeWidth="13"
              strokeLinecap="butt"
              initial={{ strokeDasharray: `0 ${c}` }}
              animate={{ strokeDasharray: `${Math.max(len - 2, 0)} ${c}` }}
              strokeDashoffset={-offset}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          );
          offset += len;
          return seg;
        })}
      <g className="rotate-90 [transform-origin:60px_60px]">
        <text
          x="60"
          y="60"
          textAnchor="middle"
          className="fill-malam text-[26px] font-extrabold tabular-nums"
        >
          {nf.format(total)}
        </text>
        <text
          x="60"
          y="78"
          textAnchor="middle"
          className="fill-current text-[9.5px] font-bold tracking-[0.18em] text-tinta/70"
        >
          {caption.toUpperCase()}
        </text>
      </g>
    </svg>
  );
}
