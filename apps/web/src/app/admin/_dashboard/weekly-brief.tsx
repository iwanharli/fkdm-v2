"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bot,
  ChevronDown,
  Lightbulb,
  MapPin,
  Siren,
  Tags,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Skeleton } from "@/components/ui/skeleton";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AnalysisDetail, LevelBadge, SourceBadge, weekLabel } from "../analysis/insights";

/** Accent line along the top, by alert level. */
const LEVEL_LINE = {
  normal: "from-[#2fc28a] via-[#7ee2b8] to-[#2fc28a]",
  waspada: "from-[#f8b52c] via-[#ffd77a] to-[#f8b52c]",
  siaga: "from-[#f47230] via-[#ffab7a] to-[#f47230]",
  awas: "from-[#d62839] via-[#ff7b88] to-[#d62839]",
} as const;

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
});

/**
 * Last week's analysis at the top of the dashboard: the week's headline, alert level, summary,
 * the numbers and the first steps to take. Always the latest finished week of the staff
 * member's own region, independent of the page's filters.
 */
export function WeeklyBrief() {
  const query = useQuery({
    ...orpc.admin.aiSummaries.queryOptions({ input: { page: 1, pageSize: 1 } }),
    staleTime: 10 * 60_000,
  });
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);

  if (query.isPending) return <Skeleton className="h-56 w-full rounded-3xl" />;
  const s = query.data?.items[0];
  if (!s) return null;
  const a = s.analysis;
  const f = s.facts;
  const change = f?.changePercent ?? null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="relative isolate overflow-hidden rounded-3xl bg-[linear-gradient(120deg,#0b1736_0%,#16285a_55%,#24346e_100%)] text-white shadow-[0_30px_60px_-34px_rgba(11,23,54,0.85)]"
    >
      {/* Level-coloured line, a drifting gold glow, faint dots and one light sweep on arrival. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 top-0 h-1 bg-gradient-to-r",
          LEVEL_LINE[a?.level ?? "normal"],
        )}
      />
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 -z-10 size-80 rounded-full bg-emas/25 blur-3xl"
        animate={{ x: [0, -30, 0], y: [0, 20, 0] }}
        transition={{ duration: 12, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 size-72 rounded-full bg-[#3d7bf0]/20 blur-3xl"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_left,black,transparent_70%)]"
      />
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/3 -z-10 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/10 to-transparent"
        initial={{ x: "0%" }}
        animate={{ x: "450%" }}
        transition={{ delay: 0.4, duration: 1.6, ease: "easeInOut" }}
      />

      <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:p-7">
        <div className="min-w-0">
          <motion.div {...rise(0.1)} className="flex flex-wrap items-center gap-3">
            <span className="relative grid size-11 place-items-center rounded-2xl bg-emas text-malam shadow-[0_8px_20px_-8px_rgba(245,184,46,0.8)]">
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-ping rounded-2xl bg-emas/40 [animation-duration:2.6s]"
              />
              <Bot className="relative size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold leading-tight">Analisis pekan lalu</h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-white/65">
                Pekan {weekLabel(s.weekStart, s.weekEnd)}
                <SourceBadge provider={s.provider} dark />
                {a && <LevelBadge level={a.level} />}
              </p>
            </div>
          </motion.div>

          {a && (
            <motion.p
              {...rise(0.2)}
              className="mt-5 max-w-4xl text-xl leading-snug font-extrabold tracking-tight text-balance sm:text-2xl"
            >
              {a.headline}
            </motion.p>
          )}
          <motion.div {...rise(0.3)} className="mt-4 max-w-4xl">
            <p
              className={cn(
                "border-l-2 border-emas pl-4 text-[15px] leading-relaxed text-white/80",
                !open && "line-clamp-3",
              )}
            >
              {s.summary}
            </p>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="mt-2 ml-4 inline-flex items-center gap-1 text-xs font-bold text-emas hover:underline"
            >
              {open ? "Ringkas" : "Selengkapnya"}
              <ChevronDown
                className={cn("size-3.5 transition-transform", open && "rotate-180")}
                aria-hidden="true"
              />
            </button>
          </motion.div>
          {f && f.keywords.length > 0 && (
            <motion.div {...rise(0.4)} className="mt-4 flex flex-wrap gap-1.5">
              {f.keywords.slice(0, 5).map((k) => (
                <span
                  key={k}
                  className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/80 ring-1 ring-white/10"
                >
                  {k}
                </span>
              ))}
            </motion.div>
          )}
        </div>

        <motion.aside
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.25, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 backdrop-blur-sm"
        >
          {f && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white/[0.06] p-2.5">
                <p className="text-2xl font-extrabold tabular-nums">
                  <AnimatedNumber value={f.total} />
                </p>
                <p className="text-[11px] text-white/60">laporan</p>
              </div>
              <div className="rounded-xl bg-white/[0.06] p-2.5">
                <p
                  className={cn(
                    "flex items-center gap-0.5 text-2xl font-extrabold tabular-nums",
                    change && change > 0
                      ? "text-[#ff9b9b]"
                      : change && change < 0
                        ? "text-[#7ee2b8]"
                        : "",
                  )}
                >
                  {change ? (
                    <>
                      {change > 0 ? (
                        <ArrowUpRight className="size-5" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="size-5" aria-hidden="true" />
                      )}
                      {Math.abs(Math.round(change))}%
                    </>
                  ) : (
                    "-"
                  )}
                </p>
                <p className="text-[11px] text-white/60">dari pekan lalu</p>
              </div>
              <div className="rounded-xl bg-white/[0.06] p-2.5">
                <p
                  className={cn(
                    "flex items-center gap-1 text-2xl font-extrabold tabular-nums",
                    f.urgent > 0 && "text-[#ff9b9b]",
                  )}
                >
                  {f.urgent > 0 && <Siren className="size-4" aria-hidden="true" />}
                  <AnimatedNumber value={f.urgent} />
                </p>
                <p className="text-[11px] text-white/60">mendesak</p>
              </div>
            </div>
          )}

          {a && a.recommendations.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emas">
                <Lightbulb className="size-3.5" aria-hidden="true" /> Tindak lanjut utama
              </p>
              <ol className="space-y-2">
                {a.recommendations.slice(0, 2).map((r, i) => (
                  <motion.li
                    key={r}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.45 + i * 0.12 }}
                    className="flex gap-2.5 text-sm leading-snug text-white/85"
                  >
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emas text-[11px] font-extrabold text-malam">
                      {i + 1}
                    </span>
                    <span className="line-clamp-3">{r}</span>
                  </motion.li>
                ))}
              </ol>
            </div>
          )}

          {!a && f && (f.topCategories.length > 0 || f.topRegions.length > 0) && (
            <dl className="mt-4 space-y-2.5 text-sm">
              {f.topCategories[0] && (
                <div>
                  <dt className="flex items-center gap-1.5 text-xs font-bold text-emas">
                    <Tags className="size-3.5" aria-hidden="true" /> Bidang terbanyak
                  </dt>
                  <dd className="mt-0.5 text-white/85">
                    {f.topCategories
                      .slice(0, 2)
                      .map((c) => `${c.name} (${c.count})`)
                      .join(", ")}
                  </dd>
                </div>
              )}
              {f.topRegions[0] && (
                <div>
                  <dt className="flex items-center gap-1.5 text-xs font-bold text-emas">
                    <MapPin className="size-3.5" aria-hidden="true" /> Wilayah terbanyak
                  </dt>
                  <dd className="mt-0.5 text-white/85">
                    {f.topRegions
                      .slice(0, 2)
                      .map((r) => `${r.name} (${r.count})`)
                      .join(", ")}
                  </dd>
                </div>
              )}
            </dl>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
            {a ? (
              <button
                type="button"
                onClick={() => setFull((v) => !v)}
                aria-expanded={full}
                aria-controls="weekly-brief-full"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emas px-4 py-2.5 text-sm font-bold text-malam transition hover:bg-emas-2"
              >
                {full ? "Tutup analisis" : "Baca analisis lengkap"}
                <ChevronDown
                  className={cn("size-4 transition-transform", full && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
            ) : (
              <Link
                href="/admin/analysis/ringkasan"
                className="group inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emas px-4 py-2.5 text-sm font-bold text-malam transition hover:bg-emas-2"
              >
                Lihat ringkasan
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            )}
          </div>
        </motion.aside>
      </div>
      {a && full && (
        <motion.div
          id="weekly-brief-full"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mx-6 mb-6 rounded-2xl bg-white p-5 text-malam lg:mx-7"
        >
          <AnalysisDetail a={a} />
          <Link
            href="/admin/analysis/ringkasan"
            className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#1d4fd7] hover:underline"
          >
            Ringkasan pekan sebelumnya <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </motion.div>
      )}
      <p className="border-t border-white/10 px-6 py-2.5 text-[11px] text-white/45 lg:px-7">
        Pekan terakhir yang sudah selesai di wilayah tugas Anda, ditulis setiap Senin pukul 06.00
        WIB. Tidak mengikuti filter wilayah dan periode di atas.
      </p>
    </motion.section>
  );
}
