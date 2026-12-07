"use client";

import { Inbox } from "lucide-react";
import { motion } from "motion/react";
import { nf } from "./format";

export const BAR = "#1c2f63"; // single-series marks: one hue (malam-3)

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
    <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-tinta/50">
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
            <span className="w-12 text-right text-xs text-tinta/50 tabular-nums">
              {pct(s.count)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
