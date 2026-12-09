"use client";

import { ALERTNESS_PARTS, type alertness, type Dashboard, type ReportListItem } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleGauge,
  Info,
  PieChart,
  ShieldCheck,
  Siren,
  Trophy,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useContext, useEffect, useState } from "react";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Donut,
  ExpandContext,
  Figure,
  Gauge,
  GLASS,
  LEVEL_STYLE,
  Lines,
  Panel,
  WELL,
} from "./cc-ui";

// The command center cards: alertness, top regions (with their urgent reports), the report
// summary, and the figures strip of narrow screens.

const LEVEL_NAME: Record<string, string> = {
  kota: "Kota",
  kecamatan: "Kecamatan",
  kelurahan: "Kelurahan",
};

/* ================================================================ left */

function Delta({ now, before }: { now: number; before: number | undefined }) {
  if (before === undefined) return null;
  const diff = now - before;
  if (!diff) return <span className="text-xs font-semibold text-tinta/70">tetap</span>;
  const Icon = diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center text-xs font-bold",
        diff > 0 ? "text-ondel" : "text-[#1d6b4c]",
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {nf.format(Math.abs(diff))}
    </span>
  );
}

export function AlertnessPanel({
  index,
  dash,
  height,
}: {
  index: ReturnType<typeof alertness> | null;
  dash: Dashboard | undefined;
  height?: number;
}) {
  const [explain, setExplain] = useState(false);
  const t = dash?.totals;
  const p = dash?.previous ?? undefined;
  return (
    <Panel
      icon={CircleGauge}
      accent="#3d7bf0"
      title="Kewaspadaan"
      detail="alertness"
      style={height ? { height } : undefined}
      bodyClassName="flex items-center [&>*]:w-full"
      tone="text-[#1d4fd7] bg-[#eaf1ff]"
      aside={
        <button
          type="button"
          onClick={() => setExplain((e) => !e)}
          aria-expanded={explain}
          aria-label="Cara hitung indeks"
          title="Cara hitung indeks"
          className="grid size-6 place-items-center rounded-md text-tinta/70 ring-1 ring-malam/15 hover:text-malam"
        >
          <Info className="size-4" aria-hidden="true" />
        </button>
      }
    >
      {!index ? (
        <Lines n={3} />
      ) : (
        <div className="grid grid-cols-[132px_1fr] items-center gap-3">
          <div className="flex flex-col items-center">
            <Gauge score={index.score} level={index.level} />
            <span
              className={cn(
                "-mt-3 rounded-md px-2.5 py-0.5 text-xs font-extrabold tracking-[0.18em] uppercase ring-2",
                LEVEL_STYLE[index.level].pill,
              )}
            >
              {LEVEL_STYLE[index.level].label}
            </span>
          </div>
          {explain ? (
            <ul className="space-y-1 text-xs">
              {ALERTNESS_PARTS.map((part) => (
                <li key={part.key} className="flex items-start justify-between gap-2">
                  <span className="text-tinta/70">{part.label}</span>
                  <span className="font-bold text-malam tabular-nums">
                    {Math.round(index.parts[part.key])}/{part.max}
                  </span>
                </li>
              ))}
              <li className="border-t border-malam/10 pt-1 text-tinta/70">
                Waspada 25 · Siaga 50 · Awas 75
              </li>
            </ul>
          ) : (
            <ul className="space-y-1.5">
              {[
                { label: "Masuk", value: t?.total, before: p?.total },
                { label: "Mendesak", value: t?.urgentPending, before: p?.urgentPending, red: true },
                { label: "Menunggu", value: t?.submitted, before: p?.submitted },
              ].map((s) => (
                <li key={s.label} className={cn(WELL, "flex items-center gap-2 px-3 py-1.5")}>
                  <span className="flex-1 text-xs font-bold tracking-[0.08em] text-tinta/70 uppercase">
                    {s.label}
                  </span>
                  {s.value !== undefined && <Delta now={s.value} before={s.before} />}
                  <span
                    className={cn(
                      "w-9 text-right text-xl leading-none font-extrabold",
                      s.red && s.value ? "text-ondel" : "text-malam",
                    )}
                  >
                    {s.value === undefined ? "-" : <Figure value={s.value} />}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

/** Every region with reports, busiest first, as an auto-advancing slider; the shown one is lit on the map. */
export function RankingPanel({
  rows,
  level,
  onFocus,
  query,
  urgent,
  onReport,
}: {
  rows:
    | {
        code: string;
        name: string;
        total: number;
        waiting: number;
        late: number;
        decided: number;
      }[]
    | undefined;
  level: string | undefined;
  onFocus: (code: string | null) => void;
  query: { regionCode?: string; days: number | null; from?: string; to?: string };
  /** Urgent reports of the shown region (the command center fetches them as the slide changes). */
  urgent: { items: ReportListItem[]; total: number } | undefined;
  onReport: (code: string) => void;
}) {
  const expand = useContext(ExpandContext);
  const top = [...(rows ?? [])].filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = top.length;
  const at = count ? i % count : 0;
  const r = top[at];
  // The shown region's own mix of fields.
  const region = useQuery({
    ...orpc.admin.dashboard.queryOptions({ input: { ...query, regionCode: r?.code } }),
    enabled: !!r,
    staleTime: 60_000,
  });
  const fields = region.data?.byField ?? [];
  // Several urgent reports in the region take turns while it is shown.
  const urgentItems = urgent?.items ?? [];
  const [u, setU] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: start again for each region's list
  useEffect(() => setU(0), [urgent]);
  useEffect(() => {
    if (urgentItems.length < 2) return;
    const t = setInterval(() => setU((n) => (n + 1) % urgentItems.length), 3500);
    return () => clearInterval(t);
  }, [urgentItems.length]);
  const uAt = urgentItems.length ? u % urgentItems.length : 0;
  const ur = urgentItems[uAt];
  const fieldSum = fields.reduce((n, f) => n + f.count, 0);
  useEffect(() => {
    if (count < 2 || paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % count), 6000);
    return () => clearInterval(t);
  }, [count, paused]);
  useEffect(() => {
    onFocus(r?.code ?? null);
  }, [r?.code, onFocus]);
  useEffect(() => () => onFocus(null), [onFocus]);
  const max = Math.max(1, ...top.map((x) => x.total));
  return (
    <Panel
      icon={Trophy}
      accent="#f5b82e"
      title="Wilayah teratas"
      tone="text-[#8a5a00] bg-emas/20"
      detail="ranking"
      aside={
        level && (
          <span className="text-xs font-bold tracking-[0.1em] text-tinta/70 uppercase">
            {LEVEL_NAME[level] ?? level}
          </span>
        )
      }
    >
      {!rows ? (
        <Lines n={2} />
      ) : !r ? (
        <p className="py-3 text-center text-sm text-tinta/70">Belum ada laporan di periode ini.</p>
      ) : (
        // biome-ignore lint/a11y/noStaticElementInteractions: hover only pauses the slider
        <div
          className="flex h-full flex-col justify-between gap-2"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={r.code}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.25 }}
              className="block w-full text-left"
            >
              <span className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl text-lg font-extrabold",
                    at === 0 ? "bg-emas text-[#0b1736]" : "bg-malam/[0.07] text-malam",
                  )}
                >
                  {at + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-extrabold text-malam">
                    {shortRegion(r.name)}
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-malam/[0.06]">
                    <motion.span
                      className="block h-full rounded-full bg-gradient-to-r from-emas to-[#f97316]"
                      initial={{ width: 0 }}
                      animate={{ width: `${(r.total / max) * 100}%` }}
                    />
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-2xl leading-none font-extrabold text-[#8a5a00] tabular-nums">
                    {nf.format(r.total)}
                  </span>
                  <span className="text-xs text-tinta/70">laporan</span>
                </span>
              </span>
              <span className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                {[
                  { label: "Menunggu", value: nf.format(r.waiting) },
                  { label: "Lewat", value: nf.format(r.late), red: r.late > 0 },
                  {
                    label: "Diputuskan",
                    value: r.total ? `${Math.round((r.decided / r.total) * 100)}%` : "-",
                  },
                ].map((x) => (
                  <span key={x.label} className={cn(WELL, "px-2 py-1.5")}>
                    <span
                      className={cn(
                        "block text-sm font-extrabold tabular-nums",
                        x.red ? "text-ondel" : "text-malam",
                      )}
                    >
                      {x.value}
                    </span>
                    <span className="block text-xs text-tinta/70">{x.label}</span>
                  </span>
                ))}
              </span>
            </motion.div>
          </AnimatePresence>
          {/* Fixed heights below (fields, urgent) so the card never changes size between slides. */}
          <div className="h-[104px] border-t border-malam/[0.08] pt-2">
            <p className="mb-1.5 text-xs font-extrabold tracking-[0.14em] text-tinta/70 uppercase">
              Porsi bidang
            </p>
            {!region.data ? (
              <div className="space-y-2">
                <div className="skeleton h-2 w-full" />
                <div className="skeleton h-3 w-2/3" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            ) : !fields.length ? (
              <p className="text-xs text-tinta/70">Belum ada laporan.</p>
            ) : (
              <motion.div key={r.code} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                  {fields.map((f) => (
                    <motion.span
                      key={f.code}
                      className="h-full first:rounded-l-full last:rounded-r-full"
                      style={{ background: f.color ?? "#64748b" }}
                      initial={{ width: 0 }}
                      animate={{ width: `${(f.count / fieldSum) * 100}%` }}
                      title={`${f.name}: ${f.count}`}
                    />
                  ))}
                </div>
                <ul className="mt-2 space-y-1">
                  {fields.slice(0, 3).map((f) => (
                    <li key={f.code} className="flex h-4 items-center gap-2 text-xs">
                      <span
                        className="size-2 shrink-0 rounded-sm"
                        style={{ background: f.color ?? "#64748b" }}
                      />
                      <span className="flex-1 truncate font-semibold text-malam">{f.name}</span>
                      <span className="font-bold text-malam tabular-nums">
                        {nf.format(f.count)}
                      </span>
                      <span className="w-9 text-right text-tinta/70 tabular-nums">
                        {Math.round((f.count / fieldSum) * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </div>
          <div className="border-t border-malam/[0.08] pt-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => expand?.("spotlight")}
                title="Lihat semua laporan mendesak"
                className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em] text-tinta/70 uppercase transition hover:text-malam"
              >
                <Siren className="size-3.5 text-ondel" aria-hidden="true" />
                Mendesak di {shortRegion(r.name)} ›
              </button>
              {urgentItems.length > 1 && (
                <span className="text-xs font-bold text-tinta/70 tabular-nums">
                  {uAt + 1}/{urgent?.total ?? urgentItems.length}
                </span>
              )}
            </div>
            {!urgent ? (
              <div className="skeleton h-[52px] w-full" />
            ) : !ur ? (
              <div className="flex h-[52px] items-center gap-2.5 rounded-xl bg-kelapa/[0.08] px-3 ring-1 ring-kelapa/20">
                <ShieldCheck className="size-5 shrink-0 text-[#1d6b4c]" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-bold whitespace-nowrap text-[#1d6b4c]">
                    Aman terkendali
                  </span>
                  <span className="block truncate text-xs text-tinta/70">
                    Tidak ada laporan mendesak.
                  </span>
                </span>
              </div>
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                <motion.button
                  key={ur.code}
                  type="button"
                  onClick={() => onReport(ur.code)}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="relative flex h-[52px] w-full flex-col justify-center overflow-hidden rounded-xl bg-ondel/[0.06] pr-3 pl-3.5 text-left ring-1 ring-ondel/20 transition hover:bg-ondel/10"
                >
                  <span className="absolute inset-y-0 left-0 w-1 bg-ondel" />
                  <span className="line-clamp-1 text-sm font-bold text-malam">{ur.title}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-tinta/70">
                    <span
                      className={cn(
                        "font-bold",
                        ur.status === "submitted"
                          ? "text-[#8a5a00]"
                          : ur.status === "accepted"
                            ? "text-[#1d6b4c]"
                            : "text-tinta/70",
                      )}
                    >
                      {ur.status === "submitted"
                        ? "Menunggu"
                        : ur.status === "accepted"
                          ? "Diterima"
                          : "Ditolak"}
                    </span>
                    <span className="truncate">
                      · {shortRegion(ur.districtName ?? ur.regionName)} · {ago(ur.createdAt)}
                    </span>
                  </span>
                </motion.button>
              </AnimatePresence>
            )}
          </div>
          {count > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Wilayah sebelumnya"
                onClick={() => setI((n) => (n - 1 + count) % count)}
                className="grid size-6 place-items-center rounded-md text-tinta/70 ring-1 ring-malam/15 hover:text-malam"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              {count <= 8 ? (
                <span className="flex flex-1 items-center justify-center gap-1.5">
                  {top.map((x, n) => (
                    <button
                      key={x.code}
                      type="button"
                      aria-label={`Tampilkan ${shortRegion(x.name)}`}
                      onClick={() => setI(n)}
                      className={cn(
                        "relative h-1.5 overflow-hidden rounded-full transition-all",
                        n === at ? "w-8 bg-malam/15" : "w-1.5 bg-malam/20 hover:bg-malam/35",
                      )}
                    >
                      {n === at && (
                        <motion.span
                          key={`${x.code}-${paused}`}
                          className="absolute inset-y-0 left-0 bg-emas"
                          initial={{ width: paused ? "100%" : "0%" }}
                          animate={{ width: "100%" }}
                          transition={{ duration: paused ? 0 : 6, ease: "linear" }}
                        />
                      )}
                    </button>
                  ))}
                </span>
              ) : (
                <span className="flex flex-1 items-center gap-2">
                  <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-malam/15">
                    <motion.span
                      key={`${at}-${paused}`}
                      className="absolute inset-y-0 left-0 bg-emas"
                      initial={{ width: paused ? "100%" : "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: paused ? 0 : 6, ease: "linear" }}
                    />
                  </span>
                  <span className="text-xs font-bold text-tinta/70 tabular-nums">
                    {at + 1} / {count}
                  </span>
                </span>
              )}
              <button
                type="button"
                aria-label="Wilayah berikutnya"
                onClick={() => setI((n) => (n + 1) % count)}
                className="grid size-6 place-items-center rounded-md text-tinta/70 ring-1 ring-malam/15 hover:text-malam"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

/* ================================================================ right */

/** Status mix, review performance and fields in one compact card; each section opens its detail. */
export function SummaryPanel({
  dash,
  queue,
  sla,
}: {
  dash: Dashboard | undefined;
  queue: { urgent: number; normal: number; late: number } | undefined;
  sla: { high: number; normal: number } | undefined;
}) {
  const expand = useContext(ExpandContext);
  const t = dash?.totals;
  const parts = t
    ? [
        { label: "Menunggu", value: t.submitted, color: "#f5b82e" },
        { label: "Diterima", value: t.accepted, color: "#22a06b" },
        { label: "Ditolak", value: t.rejected, color: "#dc2626" },
      ]
    : [];
  const decided = t ? t.accepted + t.rejected : 0;
  const pct = t?.total ? Math.round((decided / t.total) * 100) : 0;
  const fields = dash?.byField ?? [];
  const fieldSum = fields.reduce((n, f) => n + f.count, 0);
  const section = (label: string, key: string, aside?: ReactNode) => (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={() => expand?.(key)}
        className="text-xs font-extrabold tracking-[0.14em] text-tinta/70 uppercase transition hover:text-malam"
        title="Lihat detail"
      >
        {label} ›
      </button>
      {aside}
    </div>
  );
  return (
    <Panel
      icon={PieChart}
      title="Ringkasan laporan"
      accent="#2a9d6f"
      tone="text-[#1d6b4c] bg-kelapa/12"
      detail="status"
    >
      {!t ? (
        <Lines n={3} />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Donut parts={parts} total={t.total} caption="Laporan" className="size-[76px]" />
            <ul className="min-w-0 flex-1 space-y-1">
              {parts.map((p) => (
                <li key={p.label} className="flex items-center gap-2 text-sm">
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                  <span className="flex-1 font-semibold text-malam">{p.label}</span>
                  <span className="font-extrabold text-malam tabular-nums">
                    {nf.format(p.value)}
                  </span>
                  <span className="w-10 text-right text-xs text-tinta/70 tabular-nums">
                    {t.total ? Math.round((p.value / t.total) * 100) : 0}%
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-malam/[0.08] pt-2.5">
            {section(
              "Kinerja tinjau",
              "review",
              sla && (
                <span className="text-xs text-tinta/70">
                  tenggat {sla.high}/{sla.normal} jam
                </span>
              ),
            )}
            <div className="flex items-center gap-3">
              <span className="text-2xl leading-none font-extrabold text-malam">
                <Figure value={pct} />
                <span className="text-sm">%</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block h-1.5 overflow-hidden rounded-full bg-malam/[0.06]">
                  <motion.span
                    className="block h-full rounded-full bg-gradient-to-r from-kelapa to-emas"
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                  />
                </span>
                <span className="mt-0.5 block text-xs text-tinta/70">
                  {nf.format(decided)} dari {nf.format(t.total)} diputuskan
                </span>
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
              {[
                { label: "Mendesak", value: queue?.urgent ?? t.urgentPending, red: true },
                {
                  label: "Biasa",
                  value: queue?.normal ?? Math.max(t.submitted - t.urgentPending, 0),
                },
                { label: "Lewat", value: queue?.late, red: true },
              ].map((x) => (
                <span key={x.label} className={cn(WELL, "px-2 py-1")}>
                  <span
                    className={cn(
                      "block text-base font-extrabold tabular-nums",
                      x.red && x.value ? "text-ondel" : "text-malam",
                    )}
                  >
                    {x.value === undefined ? "-" : nf.format(x.value)}
                  </span>
                  <span className="block text-xs text-tinta/70">{x.label}</span>
                </span>
              ))}
            </div>
          </div>

          {fields.length > 0 && (
            <div className="border-t border-malam/[0.08] pt-2.5">
              {section("Bidang", "fields")}
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                {fields.map((f) => (
                  <motion.span
                    key={f.code}
                    className="h-full first:rounded-l-full last:rounded-r-full"
                    style={{ background: f.color ?? "#64748b" }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(f.count / fieldSum) * 100}%` }}
                    title={`${f.name}: ${f.count}`}
                  />
                ))}
              </div>
              <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                {fields.slice(0, 6).map((f) => (
                  <li key={f.code} className="flex items-center gap-1.5 text-xs">
                    <span
                      className="size-2 rounded-sm"
                      style={{ background: f.color ?? "#64748b" }}
                    />
                    <span className="font-semibold text-malam">{f.name}</span>
                    <span className="text-tinta/70 tabular-nums">{nf.format(f.count)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export function MobileStrip({
  dash,
  score,
}: {
  dash: Dashboard | undefined;
  score: number | undefined;
}) {
  const t = dash?.totals;
  const items = [
    { label: "IKW", value: score },
    { label: "Masuk", value: t?.total },
    { label: "Mendesak", value: t?.urgentPending, red: true },
    { label: "Menunggu", value: t?.submitted },
  ];
  return (
    <div className={cn(GLASS, "grid grid-cols-4 divide-x divide-malam/10 py-2.5")}>
      {items.map((i) => (
        <div key={i.label} className="px-2 text-center">
          <p
            className={cn(
              "text-xl font-extrabold tabular-nums",
              i.red && i.value ? "text-ondel" : "text-malam",
            )}
          >
            {i.value === undefined ? "-" : nf.format(i.value)}
          </p>
          <p className="truncate text-xs text-tinta/70">{i.label}</p>
        </div>
      ))}
    </div>
  );
}
