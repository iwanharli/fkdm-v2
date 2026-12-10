"use client";

import type { AiSummariesInput, WeeklySummary } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bot,
  CalendarRange,
  ChevronDown,
  FileText,
  Flame,
  MapPin,
  Search,
  ShieldAlert,
  Siren,
  Sparkles,
  Tags,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { StatTile } from "@/components/admin/stat-tile";
import { SummariesSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass } from "@/components/ui/form";
import { PagerBar } from "@/components/ui/pagination";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { AnalysisDetail, FactsRow, LevelBadge, SourceBadge, weekLabel } from "../insights";

type Level = NonNullable<AiSummariesInput["levels"]>[number];

/** Alert levels in order, with the colour used on the timeline and the card edge. */
const LEVELS: { value: Level; label: string; color: string }[] = [
  { value: "normal", label: "Normal", color: "#2fc28a" },
  { value: "waspada", label: "Waspada", color: "#f8b52c" },
  { value: "siaga", label: "Siaga", color: "#f47230" },
  { value: "awas", label: "Awas", color: "#d62839" },
];
const NO_LEVEL = "#c3c8d4";
const colorOf = (level: Level | null) => LEVELS.find((l) => l.value === level)?.color ?? NO_LEVEL;

const TOGGLES = [
  { key: "urgent", label: "Ada laporan mendesak", icon: Siren },
  { key: "rising", label: "Laporan naik", icon: TrendingUp },
  { key: "ai", label: "Ditulis AI", icon: Sparkles },
] as const;

const dayMonth = (d: string, year = false) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
  });

const monthShort = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { timeZone: "UTC", month: "short" });

/** Every weekly summary of the chosen region and period, newest first, with filters. */
export function SummariesView() {
  const filters = useGlobalFilters();
  const { get, set } = useStoredFilters("admin.summaries");
  const [q, setQ] = useState(get("q"));
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text should restart the timer
  useEffect(() => {
    const t = setTimeout(() => q !== get("q") && set({ q }), 350);
    return () => clearTimeout(t);
  }, [q]);

  const levels = get("levels")
    .split(",")
    .filter((l): l is Level => LEVELS.some((x) => x.value === l));
  const input: AiSummariesInput = {
    ...filters.query,
    levels: levels.length ? levels : undefined,
    q: get("q") || undefined,
    urgent: get("urgent") === "1" || undefined,
    rising: get("rising") === "1" || undefined,
    aiOnly: get("ai") === "1" || undefined,
    page: Math.max(1, Number(get("page")) || 1),
    pageSize: Number(get("size")) || 12,
  };
  // Weeks whose analysis was opened or closed by hand (the newest starts open), and a week picked
  // on the timeline to scroll to once its page has loaded.
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const list = useQuery({
    ...orpc.admin.aiSummaries.queryOptions({ input }),
    placeholderData: keepPreviousData,
  });
  const data = list.data;
  // biome-ignore lint/correctness/useExhaustiveDependencies: hand-opened cards reset when the filters change
  useEffect(() => setToggled(new Set()), [JSON.stringify({ ...input, page: 0 })]);
  const filtered = !!(levels.length || get("q") || get("urgent") || get("rising") || get("ai"));

  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => {
    if (!target || !data?.items.some((s) => s.weekStart === target)) return;
    const newest = data.page === 1 && data.items[0]?.weekStart === target;
    setToggled((t) => {
      const next = new Set(t);
      if (newest) next.delete(target);
      else next.add(target);
      return next;
    });
    document.getElementById(`pekan-${target}`)?.scrollIntoView({ behavior: "smooth" });
    setTarget(null);
  }, [target, data]);

  const jumpTo = (weekStart: string) => {
    if (!data) return;
    const newestFirst = data.timeline.filter((w) => w.match).reverse();
    const index = newestFirst.findIndex((w) => w.weekStart === weekStart);
    if (index < 0) return;
    const page = Math.floor(index / data.pageSize) + 1;
    if (page !== data.page) set({ page: String(page) });
    setTarget(weekStart);
  };

  const toggleLevel = (l: Level) =>
    set({
      levels: (levels.includes(l) ? levels.filter((x) => x !== l) : [...levels, l]).join(","),
    });
  const reset = () => {
    setQ("");
    set({ levels: "", q: "", urgent: "", rising: "", ai: "" });
  };

  return (
    <>
      <PageHeader
        title="Ringkasan mingguan"
        subtitle={
          <Link href="/admin/analysis" className="inline-flex items-center gap-1 hover:text-ondel">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Analisis laporan
          </Link>
        }
        actions={<GlobalFilters />}
      />

      <div className="space-y-5">
        <div className="space-y-3 rounded-2xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative block min-w-56 flex-1">
              <span className="sr-only">Cari di ringkasan</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/70"
                aria-hidden="true"
              />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari isu, misalnya banjir atau tawuran"
                className={cn(inputClass, "py-2.5 pl-10 text-sm")}
              />
            </label>
            <fieldset className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-krem/70 p-1 [scrollbar-width:none]">
              <legend className="sr-only">Tingkat kewaspadaan</legend>
              {LEVELS.map((l) => {
                const on = levels.includes(l.value);
                return (
                  <button
                    key={l.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleLevel(l.value)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold whitespace-nowrap transition",
                      on ? "bg-malam text-white shadow-sm" : "text-malam/75 hover:text-malam",
                    )}
                  >
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: l.color }}
                      aria-hidden="true"
                    />
                    {l.label}
                  </button>
                );
              })}
            </fieldset>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {TOGGLES.map((t) => {
              const on = get(t.key) === "1";
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ [t.key]: on ? "" : "1" })}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold whitespace-nowrap ring-1 transition",
                    on
                      ? "bg-emas/20 text-malam ring-emas/60"
                      : "text-tinta/75 ring-malam/10 hover:text-malam hover:ring-malam/20",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" /> {t.label}
                </button>
              );
            })}
            {filtered && (
              <button
                type="button"
                onClick={reset}
                className="ml-auto inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold text-[#1d4fd7] hover:underline"
              >
                <X className="size-4" aria-hidden="true" /> Hapus filter
              </button>
            )}
          </div>
        </div>

        {!data ? (
          list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : (
            <SummariesSkeleton />
          )
        ) : (
          <>
            {filters.shownRegion && data.scope.code !== filters.shownRegion && (
              <p className="flex items-start gap-2 rounded-xl bg-[#eaf1ff] px-4 py-2.5 text-sm text-[#1d4fd7]">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                Ringkasan mingguan dibuat per wilayah tugas. Yang ditampilkan: {data.scope.name}.
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile
                index={0}
                label="Pekan"
                icon={CalendarRange}
                tone="blue"
                value={data.total}
                note={data.scope.name}
              />
              <StatTile
                index={1}
                label="Laporan"
                icon={FileText}
                tone="slate"
                value={data.stats.reports}
                note="Jumlah dari pekan yang tampil"
              />
              <StatTile
                index={2}
                label="Pekan Siaga atau Awas"
                icon={ShieldAlert}
                tone="red"
                value={data.stats.alertWeeks}
                note="Perlu perhatian lebih"
              />
              <StatTile
                index={3}
                label="Pekan tersibuk"
                icon={Flame}
                tone="amber"
                text={data.stats.busiest ? dayMonth(data.stats.busiest.weekStart) : "-"}
                note={
                  data.stats.busiest
                    ? `s.d. ${dayMonth(data.stats.busiest.weekEnd, true)}, ${nf.format(data.stats.busiest.total)} laporan`
                    : ""
                }
              />
            </div>

            {data.timeline.length > 0 && <Timeline weeks={data.timeline} onPick={jumpTo} />}

            {!data.items.length ? (
              <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-2xl bg-white px-6 text-center ring-1 ring-malam/[0.07]">
                <Bot className="size-9 text-tinta/70" aria-hidden="true" />
                <p className="font-bold text-malam">
                  {filtered ? "Tidak ada pekan yang cocok" : "Belum ada ringkasan"}
                </p>
                <p className="max-w-md text-sm text-tinta/65">
                  {filtered
                    ? "Coba longgarkan filter atau perluas periode di atas."
                    : "Ringkasan dibuat setiap Senin pukul 06.00 WIB untuk pekan sebelumnya."}
                </p>
                {filtered && (
                  <button
                    type="button"
                    onClick={reset}
                    className="mt-1 text-sm font-bold text-[#1d4fd7] hover:underline"
                  >
                    Hapus filter
                  </button>
                )}
              </div>
            ) : (
              <>
                <ol
                  className={cn(
                    "appear space-y-4 transition-opacity",
                    list.isPlaceholderData && "opacity-60",
                  )}
                >
                  {data.items.map((s, i) => (
                    <WeekCard
                      key={s.weekStart}
                      s={s}
                      open={(data.page === 1 && i === 0) !== toggled.has(s.weekStart)}
                      onToggle={() =>
                        setToggled((t) => {
                          const next = new Set(t);
                          if (!next.delete(s.weekStart)) next.add(s.weekStart);
                          return next;
                        })
                      }
                    />
                  ))}
                </ol>
                <PagerBar
                  page={data.page}
                  pageSize={data.pageSize}
                  total={data.total}
                  onPageChange={(p) => set({ page: String(p) })}
                  onPageSizeChange={(n) => set({ size: String(n) })}
                  sizes={[12, 26, 52]}
                  noun="pekan"
                  loading={list.isPlaceholderData}
                />
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}

type Week = {
  weekStart: string;
  weekEnd: string;
  level: Level | null;
  headline: string | null;
  total: number | null;
  match: boolean;
};

/** One square per week, coloured by alert level; weeks outside the filters are faded. */
function Timeline({ weeks, onPick }: { weeks: Week[]; onPick: (weekStart: string) => void }) {
  const [shown, setShown] = useState<Week | null>(null);
  const info = shown ?? weeks.findLast((w) => w.match) ?? weeks.at(-1) ?? null;
  return (
    <section className="rounded-2xl bg-white p-4 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-malam">Tingkat kewaspadaan per pekan</h2>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-tinta/70">
          {[...LEVELS, { value: "none", label: "Tanpa analisis AI", color: NO_LEVEL }].map((l) => (
            <li key={l.value} className="inline-flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={{ background: l.color }}
                aria-hidden="true"
              />
              {l.label}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex gap-0.5 pb-5">
        {weeks.map((w, i) => {
          const newMonth = w.weekStart.slice(0, 7) !== weeks[i - 1]?.weekStart.slice(0, 7);
          const label = `Pekan ${weekLabel(w.weekStart, w.weekEnd)}, ${
            LEVELS.find((l) => l.value === w.level)?.label ?? "tanpa analisis AI"
          }${w.total !== null ? `, ${w.total} laporan` : ""}${w.match ? "" : ", di luar filter"}`;
          return (
            <div key={w.weekStart} className="relative min-w-1.5 flex-1">
              <button
                type="button"
                aria-label={label}
                disabled={!w.match}
                onClick={() => onPick(w.weekStart)}
                onMouseEnter={() => setShown(w)}
                onMouseLeave={() => setShown(null)}
                onFocus={() => setShown(w)}
                onBlur={() => setShown(null)}
                className={cn(
                  "block h-9 w-full rounded-[3px] transition outline-none focus-visible:ring-2 focus-visible:ring-malam focus-visible:ring-offset-1",
                  w.match ? "cursor-pointer hover:-translate-y-0.5" : "cursor-default opacity-20",
                  shown?.weekStart === w.weekStart && "ring-2 ring-malam ring-offset-1",
                )}
                style={{ background: colorOf(w.level) }}
              />
              {newMonth && (
                <span className="absolute top-full left-0 mt-1 text-[10px] whitespace-nowrap text-tinta/60">
                  {monthShort(w.weekStart)}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {info && (
        <p className="flex min-h-5 flex-wrap items-center gap-x-2 border-t border-malam/[0.06] pt-2.5 text-sm text-tinta/80">
          <span className="font-bold text-malam">
            Pekan {weekLabel(info.weekStart, info.weekEnd)}
          </span>
          {info.level && <LevelBadge level={info.level} />}
          {info.total !== null && <span>{nf.format(info.total)} laporan</span>}
          {info.headline && <span className="min-w-0 truncate">· {info.headline}</span>}
          {!info.match && <span className="text-tinta/55">(di luar filter)</span>}
        </p>
      )}
    </section>
  );
}

function WeekCard({
  s,
  open,
  onToggle,
}: {
  s: WeeklySummary;
  open: boolean;
  onToggle: () => void;
}) {
  const a = s.analysis;
  return (
    <li
      id={`pekan-${s.weekStart}`}
      className="scroll-mt-24 overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]"
      style={{ borderLeft: `4px solid ${colorOf(a?.level ?? null)}` }}
    >
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-extrabold text-malam">Pekan {weekLabel(s.weekStart, s.weekEnd)}</h2>
          {a && <LevelBadge level={a.level} />}
          <SourceBadge provider={s.provider} />
        </div>
        {a && (
          <p className="mt-2 max-w-5xl text-lg leading-snug font-extrabold text-balance text-malam">
            {a.headline}
          </p>
        )}
        <p className="mt-2 max-w-5xl text-sm leading-relaxed text-tinta/85">{s.summary}</p>
        {s.facts && (
          <div className="mt-4 space-y-2 border-t border-malam/[0.06] pt-3">
            <FactsRow facts={s.facts} />
            {(s.facts.topCategories.length > 0 || s.facts.topRegions.length > 0) && (
              <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-tinta/70">
                {s.facts.topCategories.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Tags className="size-3.5" aria-hidden="true" />
                    {s.facts.topCategories.map((c) => `${c.name} (${c.count})`).join(", ")}
                  </span>
                )}
                {s.facts.topRegions.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {s.facts.topRegions.map((r) => `${r.name} (${r.count})`).join(", ")}
                  </span>
                )}
              </p>
            )}
          </div>
        )}
        {a && (
          <button
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#1d4fd7] hover:underline"
          >
            {open ? "Tutup analisis" : "Baca analisis lengkap"}
            <ChevronDown
              className={cn("size-4 transition-transform", open && "rotate-180")}
              aria-hidden="true"
            />
          </button>
        )}
        {a && open && <AnalysisDetail a={a} />}
      </div>
    </li>
  );
}
