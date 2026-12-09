"use client";

import { Inbox } from "lucide-react";
import { motion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { type Bucket, bucketLabel, nf } from "@/lib/format";

// Colours as CSS variables (globals.css), so the charts follow the dark theme.
// Charts below use ResponsiveContainer debounce: they redraw once a resize (e.g. the sidebar
// narrowing) has finished, not on every animation frame.
export const BAR = "var(--chart-ink)"; // single-series marks: one hue (malam-3)

/** Ranked horizontal bars in one hue, value at the tip. */
export function RankedBars({
  rows,
  withSwatch = false,
  empty,
}: {
  rows: { code: string; name: string; count: number; color?: string | null }[];
  withSwatch?: boolean;
  empty: boolean;
}) {
  if (empty || !rows.length) return <Empty />;
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <ul className="space-y-3.5">
      {rows.map((r, i) => (
        <li key={r.code}>
          <div className="mb-1.5 flex items-center gap-2 text-sm">
            {withSwatch && (
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: r.color ?? "#9aa0ad" }}
                aria-hidden="true"
              />
            )}
            <span className="truncate font-semibold text-malam">{r.name}</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-2.5 flex-1 bg-krem-2/60">
              <motion.div
                className="h-full rounded-r-[4px]"
                style={{ background: BAR }}
                initial={{ width: 0 }}
                animate={{ width: `${(r.count / max) * 100}%` }}
                transition={{ duration: 0.8, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="w-10 text-right text-sm font-bold text-malam tabular-nums">
              {nf.format(r.count)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Empty() {
  return (
    <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-tinta/70">
      <Inbox className="size-8" aria-hidden="true" />
      <p className="text-sm">Belum ada laporan pada periode ini.</p>
    </div>
  );
}

export type Segment = {
  key: string;
  label: string;
  count: number;
  color: string;
  icon?: React.ReactNode;
};

/**
 * One whole split into a few parts: a tall segmented bar (2px surface gaps between
 * segments) with a legend that always shows each part's count and share.
 */
export function SegmentBar({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((a, s) => a + s.count, 0);
  if (!total) return <Empty />;
  const pct = (n: number) => Math.round((n / total) * 1000) / 10;
  return (
    <div>
      <div
        className="flex h-9 gap-[2px] overflow-hidden rounded-lg"
        role="img"
        aria-label={segments.map((s) => `${s.label} ${s.count}`).join(", ")}
      >
        {segments
          .filter((s) => s.count > 0)
          .map((s, i) => (
            <motion.div
              key={s.key}
              className="h-full first:rounded-l-lg last:rounded-r-lg"
              style={{ background: s.color }}
              initial={{ flexGrow: 0 }}
              animate={{ flexGrow: s.count }}
              transition={{ duration: 0.8, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              title={`${s.label}: ${nf.format(s.count)} (${pct(s.count)}%)`}
            />
          ))}
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-2.5">
            <span
              className="size-3 shrink-0 rounded-[3px]"
              style={{ background: s.color }}
              aria-hidden="true"
            />
            {s.icon}
            <span className="flex-1 text-tinta/75">{s.label}</span>
            <span className="font-bold text-malam tabular-nums">{nf.format(s.count)}</span>
            <span className="w-12 text-right text-xs text-tinta/70 tabular-nums">
              {pct(s.count)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const GRID = "var(--chart-grid)";

/** Hover highlight behind a bar group, visible on both themes. */
export const BAR_CURSOR = { fill: "rgb(127 140 170 / 0.14)", stroke: "none" };

type TipItem = { name?: unknown; value?: unknown; color?: string; dataKey?: unknown };

/**
 * The house tooltip (navy on both themes) for multi-series charts: the label, then each
 * non-zero series largest first, and their total when there are several.
 */
export function SeriesTooltip({
  active,
  payload,
  label,
  format = (v) => nf.format(v),
  total = true,
}: {
  active?: boolean;
  payload?: readonly TipItem[];
  label?: unknown;
  format?: (v: number) => string;
  total?: boolean;
}) {
  if (!active || !payload?.length) return null;
  const rows = payload
    .map((p) => ({
      name: String(p.name ?? p.dataKey ?? ""),
      value: Number(p.value) || 0,
      color: p.color,
    }))
    // One series: show its value even when 0; several: only those with a value.
    .filter((r) => payload.length === 1 || r.value !== 0)
    .sort((a, b) => b.value - a.value);
  const sum = rows.reduce((a, r) => a + r.value, 0);
  return (
    <div className="min-w-44 rounded-xl bg-malam px-3 py-2.5 text-white shadow-lg ring-1 ring-white/10">
      <p className="text-xs text-white/65">{String(label ?? "")}</p>
      {rows.length ? (
        <ul className="mt-1.5 space-y-1 text-sm">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" style={{ background: r.color }} />
              <span className="min-w-0 flex-1 truncate text-white/85">{r.name}</span>
              <b className="tabular-nums">{format(r.value)}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-white/70">Tidak ada data</p>
      )}
      {total && rows.length > 1 && (
        <p className="mt-1.5 flex justify-between border-t border-white/15 pt-1.5 text-sm">
          <span className="text-white/65">Total</span>
          <b className="tabular-nums">{format(sum)}</b>
        </p>
      )}
    </div>
  );
}
const AXIS_TEXT = "#6b6b7b";

type Trend = { bucket: Bucket; points: { start: string; count: number }[] };

/**
 * Reports over time, one series: columns (dashboard) or a line with a light wash (analysis).
 * Tooltip on hover; every value is also in the "Lihat data" table.
 */
export function TrendChart({ trend, variant }: { trend: Trend; variant: "bar" | "area" }) {
  const total = trend.points.reduce((a, p) => a + p.count, 0);
  if (!total) return <Empty />;
  const data = trend.points.map((p) => ({ ...p, label: bucketLabel(p.start, trend.bucket) }));

  const axes = (
    <>
      <CartesianGrid vertical={false} stroke={GRID} />
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={{ stroke: GRID }}
        tick={{ fill: AXIS_TEXT, fontSize: 12 }}
        interval="preserveStartEnd"
        minTickGap={16}
      />
      <YAxis
        allowDecimals={false}
        tickLine={false}
        axisLine={false}
        tick={{ fill: AXIS_TEXT, fontSize: 12 }}
        width={44}
      />
      <Tooltip
        cursor={
          variant === "bar"
            ? BAR_CURSOR
            : { stroke: AXIS_TEXT, strokeWidth: 1 }
        }
        content={({ active, payload }) => {
          const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
          if (!active || !p) return null;
          return (
            <div className="rounded-xl bg-malam px-3 py-2 text-white shadow-lg">
              <p className="text-lg font-extrabold tabular-nums">{nf.format(p.count)} laporan</p>
              <p className="text-xs text-white/65">{bucketLabel(p.start, trend.bucket, true)}</p>
            </div>
          );
        }}
      />
    </>
  );

  return (
    <>
      <div className={variant === "bar" ? "h-64" : "h-72"}>
        <ResponsiveContainer width="100%" height="100%" debounce={250}>
          {variant === "bar" ? (
            <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
              {axes}
              <Bar dataKey="count" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={24} />
            </BarChart>
          ) : (
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              {axes}
              <Area
                type="monotone"
                dataKey="count"
                stroke={BAR}
                strokeWidth={2}
                fill={BAR}
                fillOpacity={0.1}
                dot={
                  data.length <= 31
                    ? { r: 4, fill: BAR, stroke: "var(--chart-gap)", strokeWidth: 2 }
                    : false
                }
                activeDot={{ r: 5, fill: BAR, stroke: "var(--chart-gap)", strokeWidth: 2 }}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-tinta/70 hover:text-malam">
          Lihat data
        </summary>
        <div className="mt-2 max-h-56 overflow-y-auto rounded-xl ring-1 ring-malam/10">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-krem text-xs text-tinta/70">
              <tr>
                <th className="px-3 py-2 font-semibold">Periode</th>
                <th className="px-3 py-2 text-right font-semibold">Laporan</th>
              </tr>
            </thead>
            <tbody>
              {trend.points.map((p) => (
                <tr key={p.start} className="border-t border-malam/5">
                  <td className="px-3 py-1.5">{bucketLabel(p.start, trend.bucket, true)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{nf.format(p.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

const SERIES_TOTAL = "var(--chart-ink)";
const SERIES_ACCEPTED = "#f5b82e";

type TwoSeries = {
  bucket: Bucket;
  points: { start: string; count: number; accepted: number }[];
};

/** Reports received and accepted over time: two lines with a light wash, legend above. */
export function TrendLines({ trend }: { trend: TwoSeries }) {
  const total = trend.points.reduce((a, p) => a + p.count, 0);
  if (!total) return <Empty />;
  const data = trend.points.map((p) => ({ ...p, label: bucketLabel(p.start, trend.bucket) }));
  const dot = trend.points.length <= 31;
  return (
    // Fills the card body, so the chart grows when a neighbouring card makes the row taller.
    <div className="flex h-full flex-col">
      <ul className="mb-2 flex justify-end gap-5 text-sm text-tinta/75">
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: SERIES_TOTAL }} />
          Laporan masuk
        </li>
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: SERIES_ACCEPTED }} />
          Diterima
        </li>
      </ul>
      <div className="min-h-64 flex-1">
        <ResponsiveContainer width="100%" height="100%" debounce={250}>
          <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="trend-total" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={SERIES_TOTAL} stopOpacity={0.18} />
                <stop offset="1" stopColor={SERIES_TOTAL} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="trend-accepted" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={SERIES_ACCEPTED} stopOpacity={0.25} />
                <stop offset="1" stopColor={SERIES_ACCEPTED} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: GRID }}
              tick={{ fill: AXIS_TEXT, fontSize: 12 }}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: AXIS_TEXT, fontSize: 12 }}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: AXIS_TEXT, strokeWidth: 1 }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !p) return null;
                return (
                  <div className="rounded-xl bg-malam px-3 py-2 text-white shadow-lg">
                    <p className="text-xs text-white/65">
                      {bucketLabel(p.start, trend.bucket, true)}
                    </p>
                    <p className="mt-1 text-sm">
                      <b className="tabular-nums">{nf.format(p.count)}</b> masuk ·{" "}
                      <b className="text-emas tabular-nums">{nf.format(p.accepted)}</b> diterima
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke={SERIES_TOTAL}
              strokeWidth={2}
              fill="url(#trend-total)"
              dot={dot ? { r: 3, fill: SERIES_TOTAL, strokeWidth: 0 } : false}
              activeDot={{ r: 5, stroke: "var(--chart-gap)", strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="accepted"
              stroke={SERIES_ACCEPTED}
              strokeWidth={2}
              fill="url(#trend-accepted)"
              dot={dot ? { r: 3, fill: SERIES_ACCEPTED, strokeWidth: 0 } : false}
              activeDot={{ r: 5, stroke: "var(--chart-gap)", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// Fallback hues for categories without their own colour; "Lainnya" is always grey.
const DONUT_FALLBACK = ["#1c2f63", "#f5b82e", "#4f8ff0", "#2a9d6f"];
const OTHER = "#d5d9e2";

/** Share of the total: a donut with the total in the middle and a legend with counts and %. */
export function Donut({
  rows,
  max = 4,
}: {
  rows: { code: string; name: string; count: number; color?: string | null }[];
  max?: number;
}) {
  const total = rows.reduce((a, r) => a + r.count, 0);
  if (!total) return <Empty />;
  const top = rows.slice(0, max).map((r, i) => ({
    ...r,
    fill: r.color ?? DONUT_FALLBACK[i % DONUT_FALLBACK.length] ?? OTHER,
  }));
  const rest = rows.slice(max).reduce((a, r) => a + r.count, 0);
  const parts = rest
    ? [...top, { code: "_other", name: "Lainnya", count: rest, fill: OTHER }]
    : top;
  const pct = (n: number) => Math.round((n / total) * 100);
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="relative mx-auto size-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%" debounce={250}>
          <PieChart>
            <Pie
              data={parts}
              dataKey="count"
              nameKey="name"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={1.5}
              stroke="var(--chart-gap)"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              isAnimationActive
            >
              {parts.map((p) => (
                <Cell key={p.code} fill={p.fill} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof parts)[number] | undefined;
                if (!active || !p) return null;
                return (
                  <div className="rounded-xl bg-malam px-3 py-2 text-sm text-white shadow-lg">
                    {p.name}: <b className="tabular-nums">{nf.format(p.count)}</b> ({pct(p.count)}%)
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <AnimatedNumber
            value={total}
            className="text-3xl font-extrabold text-malam tabular-nums"
          />
          <span className="text-xs text-tinta/65">Total</span>
        </div>
      </div>
      {/* Full-width legend: whole names, and a share bar per row in the slice colour. */}
      <ul className="flex flex-1 flex-col justify-center gap-3.5 text-sm">
        {parts.map((p, i) => (
          <li key={p.code}>
            <div className="flex items-baseline gap-2.5">
              <span
                className="size-2.5 shrink-0 translate-y-[-1px] rounded-full"
                style={{ background: p.fill }}
                aria-hidden="true"
              />
              <span className="line-clamp-2 min-w-0 flex-1 leading-snug font-semibold text-malam">
                {p.name}
              </span>
              <span className="shrink-0 font-extrabold text-malam tabular-nums">
                {pct(p.count)}%
              </span>
            </div>
            <div className="mt-1.5 ml-5 flex items-center gap-2.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-malam/[0.06]">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: p.fill }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(p.count / total) * 100}%` }}
                  transition={{ duration: 0.8, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <span className="shrink-0 text-xs text-tinta/70 tabular-nums">
                {nf.format(p.count)} laporan
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
