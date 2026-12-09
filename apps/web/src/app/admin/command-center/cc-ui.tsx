"use client";

// Building blocks of the command center: panels, the alertness gauge and scale, small charts.

import { ALERT_LEVELS, type AlertLevel } from "@fkdm/shared";
import { type LucideIcon, Maximize2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, type ReactNode, useContext, useEffect, useRef } from "react";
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

/** Opens a panel's full-screen detail; provided by the command center. */
export const ExpandContext = createContext<((key: string) => void) | null>(null);

export function Panel({
  icon: Icon,
  title,
  tone,
  aside,
  className,
  bodyClassName,
  children,
  label,
  detail,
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
  /** Key of the full-screen detail this panel opens (an expand button in its header). */
  detail?: string;
}) {
  const expand = useContext(ExpandContext);
  return (
    <section aria-label={label ?? title} className={cn(GLASS, "flex min-h-0 flex-col", className)}>
      <header className="flex items-center gap-2 px-3.5 pt-3 pb-2">
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-md", tone)}>
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-xs font-extrabold tracking-[0.16em] text-malam uppercase">
          {title}
        </h2>
        {aside}
        {detail && expand && (
          <button
            type="button"
            onClick={() => expand(detail)}
            aria-label={`Buka detail ${title.toLowerCase()}`}
            title="Lihat detail lengkap"
            className="grid size-6 shrink-0 place-items-center rounded-md text-tinta/70 ring-1 ring-malam/15 transition hover:bg-malam/5 hover:text-malam"
          >
            <Maximize2 className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </header>
      {/* No scrolling: what does not fit fades out at the bottom edge. */}
      <div
        className={cn(
          "min-h-0 flex-1 overflow-hidden px-3.5 pb-3 [mask-image:linear-gradient(to_bottom,black_calc(100%-18px),transparent)]",
          bodyClassName,
        )}
      >
        {children}
      </div>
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
export function Gauge({
  score,
  level,
  className = "max-w-[150px]",
}: {
  score: number;
  level: AlertLevel;
  className?: string;
}) {
  const style = LEVEL_STYLE[level];
  const cx = 110;
  const cy = 110;
  const r = 84;
  const at = START + (Math.min(Math.max(score, 0), 100) / 100) * SWEEP;
  const [tx, ty] = polar(cx, cy, r, at);
  return (
    <svg
      viewBox="0 0 220 196"
      className={cn("w-full", className)}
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
        y={cy + 18}
        textAnchor="middle"
        className="fill-malam text-[52px] font-extrabold tracking-tight tabular-nums"
      >
        {score}
      </text>
    </svg>
  );
}

/**
 * The 0-100 scale floating over the map, without a card: a slim segmented track where the current
 * level glows, small-caps level names, and a lit marker with the score. Shadows keep it legible
 * over any part of the map.
 */
export function Scale({ score, level }: { score: number; level: AlertLevel }) {
  const at = Math.min(Math.max(score, 0), 100);
  const color = LEVEL_STYLE[level].color;
  return (
    <div className="relative pt-7 [filter:drop-shadow(0_1px_3px_rgba(255,255,255,0.95))] dark:[filter:drop-shadow(0_1px_6px_rgba(5,11,31,0.7))]">
      <motion.div
        className="absolute top-0 -translate-x-1/2"
        initial={false}
        animate={{ left: `${at}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      >
        <span
          className="block rounded-full px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-[#0b1736] tabular-nums"
          style={{ background: color, boxShadow: `0 0 18px ${color}` }}
        >
          IKW {score}
        </span>
        <span className="mx-auto block h-2 w-px" style={{ background: color }} />
      </motion.div>
      <div className="flex gap-1">
        {ALERT_LEVELS.map((l, i) => {
          const to = ALERT_LEVELS[i + 1]?.from ?? 100;
          const active = l.level === level;
          const c = LEVEL_STYLE[l.level].color;
          return (
            <div key={l.level} style={{ width: `${to - l.from}%` }}>
              <span
                className="block h-1 rounded-full transition-opacity"
                style={{
                  background: c,
                  opacity: active ? 1 : 0.35,
                  boxShadow: active ? `0 0 12px ${c}` : undefined,
                }}
              />
              <span
                className="mt-1.5 block text-xs font-bold tracking-[0.16em] uppercase"
                style={{ color: active ? c : undefined }}
              >
                <span className={active ? undefined : "text-malam/75"}>{l.label}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- charts */

/** Two series over time: reports received (area) and accepted (line). */
export function TrendChart({
  points,
  labels,
  height = 64,
}: {
  points: { count: number; accepted: number }[];
  labels: string[];
  height?: number;
}) {
  const W = 340;
  const H = height;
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
        className="w-full overflow-visible"
        style={{ height }}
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
  className = "size-[92px]",
}: {
  parts: { label: string; value: number; color: string }[];
  total: number;
  caption: string;
  className?: string;
}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg
      viewBox="0 0 120 120"
      className={cn("shrink-0 -rotate-90", className)}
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
          y="69"
          textAnchor="middle"
          className="fill-malam text-[30px] font-extrabold tabular-nums"
        >
          {nf.format(total)}
        </text>
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- detail modal */

/** Full-screen detail over the command center: its own data, scrolls inside, Esc closes. */
export function DetailModal({
  icon: Icon,
  title,
  tone,
  subtitle,
  onClose,
  children,
}: {
  icon: LucideIcon;
  title: string;
  tone: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div
      className="fixed inset-0 z-50 flex bg-[#050b1f]/55 p-3 backdrop-blur-sm sm:p-6 lg:p-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        className="flex min-h-0 w-full flex-col overflow-hidden rounded-3xl bg-white/95 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.6)] ring-1 ring-malam/10"
      >
        <header className="flex items-center gap-3 border-b border-malam/[0.08] px-6 py-4">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone)}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-extrabold tracking-[0.16em] text-malam uppercase">
              {title}
            </h2>
            {subtitle && <p className="truncate text-sm text-tinta/70">{subtitle}</p>}
          </div>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            title="Tutup (Esc)"
            className="grid size-10 place-items-center rounded-xl text-malam ring-1 ring-malam/15 transition hover:bg-malam/5"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
      </motion.div>
    </motion.div>
  );
}
