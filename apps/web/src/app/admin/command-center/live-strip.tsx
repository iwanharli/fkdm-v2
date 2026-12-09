"use client";

import type { ReportListItem } from "@fkdm/shared";
import { ChevronDown, ChevronUp, Radio } from "lucide-react";
import { motion } from "motion/react";
import { useContext } from "react";
import { ago, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ExpandContext, Figure, GLASS } from "./cc-ui";

// The live strip of incoming reports along the bottom, and its handle when hidden.

/**
 * Incoming reports as a live strip along the bottom: the newest ten drift right to left without
 * end, reports that just arrived glow and say BARU, hovering stops it, a click opens the report.
 */
export function LiveStrip({
  items,
  total,
  fresh,
  activeCode,
  onPick,
  onHide,
}: {
  items: ReportListItem[] | undefined;
  total: number | undefined;
  fresh: ReadonlySet<string>;
  activeCode: string | null;
  onPick: (code: string) => void;
  onHide: () => void;
}) {
  const expand = useContext(ExpandContext);
  const list = items ?? [];
  // Enough copies to fill a wide screen, then the whole run twice for a seamless loop.
  const loop = list.length
    ? Array.from({ length: Math.ceil(8 / list.length) }).flatMap(() => list)
    : [];
  const duration = Math.max(40, loop.length * 7);
  return (
    <motion.div
      initial={{ y: "140%", opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: "140%", opacity: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      className="absolute inset-x-3 bottom-3 z-10 hidden lg:block"
    >
      {/* Hide handle: a small pill centred just above the strip. */}
      <button
        type="button"
        onClick={onHide}
        aria-label="Sembunyikan laporan masuk"
        title="Sembunyikan"
        className={cn(
          GLASS,
          "absolute -top-8 left-1/2 grid h-6 w-11 -translate-x-1/2 place-items-center rounded-full text-tinta/70 transition hover:text-malam",
        )}
      >
        <ChevronDown className="size-4" />
      </button>
      <section
        aria-label="Laporan masuk"
        className={cn(GLASS, "cc-strip flex h-24 items-stretch overflow-hidden")}
      >
        {/* The count in the lead; the whole block opens the full list (no separate button). */}
        <button
          type="button"
          onClick={() => expand?.("feed")}
          title="Lihat daftar lengkap laporan masuk"
          className="cc-glass-head cc-strip-lead group flex w-52 shrink-0 flex-col justify-center gap-1 rounded-none border-r border-b-0 border-malam/[0.08] px-4 text-left whitespace-nowrap transition hover:bg-malam/[0.04]"
        >
          <span className="flex items-baseline gap-2">
            <span className="text-3xl leading-none font-extrabold text-[#8a5a00] tabular-nums">
              {total === undefined ? "-" : <Figure value={total} />}
            </span>
            <span className="text-sm font-bold text-malam group-hover:text-ondel">
              laporan masuk
            </span>
          </span>
          <span className="text-xs text-tinta/70">di periode ini · lihat semua</span>
        </button>
        <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_32px,black_calc(100%-32px),transparent)] motion-reduce:overflow-x-auto">
          {!items ? (
            <div className="flex h-full items-center gap-2 px-3">
              <div className="skeleton h-12 w-64" />
              <div className="skeleton h-12 w-64" />
              <div className="skeleton h-12 w-64" />
            </div>
          ) : !list.length ? (
            <p className="flex h-full items-center px-4 text-sm text-tinta/70">
              Belum ada laporan di wilayah dan periode ini.
            </p>
          ) : (
            <div
              key={list.map((r) => r.code).join()}
              className="cc-marquee flex h-full w-max items-center gap-2 py-2 pl-2"
              style={{ "--cc-marquee-duration": `${duration}s` } as React.CSSProperties}
            >
              {[...loop, ...loop].map((r, n) => {
                const isNew = fresh.has(r.code);
                const copy = n >= loop.length;
                return (
                  <button
                    // biome-ignore lint/suspicious/noArrayIndexKey: the same report repeats along the loop
                    key={`${r.code}-${n}`}
                    type="button"
                    tabIndex={copy ? -1 : undefined}
                    aria-hidden={copy || undefined}
                    onClick={() => onPick(r.code)}
                    className={cn(
                      "group relative flex h-full w-80 shrink-0 items-stretch gap-2.5 overflow-hidden rounded-xl bg-malam/[0.035] py-2 pr-3 pl-3.5 text-left ring-1 ring-malam/[0.07] transition hover:bg-malam/[0.07]",
                      activeCode === r.code && "ring-malam/30",
                      isNew &&
                        "bg-emas/[0.14] shadow-[0_0_18px_-4px_rgba(245,184,46,0.8)] ring-emas/60",
                    )}
                  >
                    <span
                      className="absolute inset-y-0 left-0 w-1"
                      style={{
                        background:
                          r.urgency === "high" ? "#d62839" : (r.categoryColor ?? "#64748b"),
                      }}
                    />
                    {/* Title at the top (up to two lines), details on the bottom line: every card lines up. */}
                    <span className="flex min-w-0 flex-1 flex-col justify-between">
                      <span className="line-clamp-2 text-sm leading-snug font-bold text-malam group-hover:text-ondel">
                        {r.title}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs text-tinta/70">
                        {isNew && (
                          <span className="shrink-0 rounded bg-emas px-1.5 leading-4 font-extrabold text-[#0b1736]">
                            BARU
                          </span>
                        )}
                        {r.urgency === "high" && (
                          <span className="shrink-0 rounded bg-ondel px-1.5 leading-4 font-extrabold text-white">
                            MENDESAK
                          </span>
                        )}
                        <span className="truncate">
                          {shortRegion(r.districtName ?? r.regionName)}
                          {r.categoryName ? ` · ${r.categoryName}` : ""} · {ago(r.createdAt)}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
}

/** The hidden strip's handle: a small pill with the live count (and new arrivals) that brings it back. */
export function StripToggle({
  total,
  fresh,
  onShow,
}: {
  total: number | undefined;
  fresh: number;
  onShow: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onShow}
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 24, opacity: 0 }}
      transition={{ type: "spring", stiffness: 360, damping: 30 }}
      aria-label="Tampilkan laporan masuk"
      title="Tampilkan laporan masuk"
      className={cn(
        GLASS,
        "group absolute bottom-3 left-1/2 z-10 hidden h-10 -translate-x-1/2 items-center gap-2.5 rounded-full pr-2 pl-3 lg:flex",
      )}
    >
      <span className="relative grid size-6 place-items-center rounded-full bg-kelapa/12 text-[#1d6b4c]">
        <Radio className="size-3.5" aria-hidden="true" />
        <span className="absolute -top-0.5 -right-0.5 flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-kelapa opacity-70" />
          <span className="relative size-2 rounded-full bg-kelapa ring-2 ring-[#fff] dark:ring-[#0b1736]" />
        </span>
      </span>
      <span className="text-lg leading-none font-extrabold text-[#8a5a00] tabular-nums">
        {total === undefined ? "-" : <Figure value={total} />}
      </span>
      <span className="text-sm font-bold text-malam">laporan masuk</span>
      {fresh > 0 && (
        <span className="rounded-full bg-emas px-2 py-0.5 text-xs font-extrabold text-[#0b1736]">
          +{fresh} baru
        </span>
      )}
      <span className="grid size-6 place-items-center rounded-full text-tinta/70 ring-1 ring-malam/15 transition group-hover:text-malam">
        <ChevronUp className="size-3.5" aria-hidden="true" />
      </span>
    </motion.button>
  );
}
