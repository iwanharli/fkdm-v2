"use client";

import type { Analysis } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Clock3,
  CornerLeftUp,
  ExternalLink,
  FileText,
  Grid3x3,
  type LucideIcon,
  MapPin,
  RotateCcw,
  Siren,
  Sparkles,
  Timer,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStaff } from "@/components/admin/admin-shell";
import { Empty, SegmentBar } from "@/components/admin/charts";
import { useGlobalFilters } from "@/components/admin/global-filters";
import { STATUS_FILTERS } from "@/components/report/status-badge";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { bucketLabel, nf, shortRegion } from "@/lib/format";
import { regionAt, staffRegionScope } from "@/lib/region";
import { patchStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { FILTER_KEYS } from "../reports/filter-chips";

/** Categorical slots 1-6 of the validated reference palette, in fixed order; "Lainnya" neutral. */
export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#6a4ce2"];
export const NEUTRAL = "#b8bcc6";
/** Sequential: one blue hue, stronger with the value. */
const heat = (v: number, max: number) =>
  v ? `rgb(37 125 224 / ${(0.22 + 0.78 * (v / max)).toFixed(2)})` : undefined;

export type Issue = { get: (k: string) => string; set: (p: Record<string, string>) => void };

export const pct = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : null;

export function hoursText(h: number | null) {
  if (h === null) return "-";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} mnt`;
  return h < 48 ? `${Math.round(h)} jam` : `${Math.round(h / 24)} hari`;
}

/** Opens the report list with the analysis filters plus `patch` (region and period are global). */
export function useOpenReports(issue: Issue) {
  const router = useRouter();
  return (patch: Record<string, string> = {}) => {
    patchStoredFilters("admin.reports", {
      ...Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])),
      category: issue.get("category"),
      status: issue.get("status"),
      urgency: issue.get("urgency"),
      ...patch,
    });
    router.push("/admin/reports");
  };
}

/** Change against the previous period: arrow, percent, colour by whether up is good. */
export function Delta({
  now,
  before,
  upIsGood = true,
  className,
}: {
  now: number;
  before: number | null | undefined;
  upIsGood?: boolean;
  className?: string;
}) {
  if (before === null || before === undefined) return null;
  if (before === 0)
    return now ? (
      <span
        className={cn(
          "text-xs font-bold tabular-nums",
          upIsGood ? "text-[#0e8a5f]" : "text-ondel",
          className,
        )}
        title="Periode sebelumnya: 0"
      >
        +{nf.format(now)}
      </span>
    ) : null;
  const p = Math.round(((now - before) / before) * 100);
  if (!p) return <span className={cn("text-xs font-bold text-tinta/55", className)}>tetap</span>;
  const Icon = p > 0 ? ArrowUp : ArrowDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-bold tabular-nums",
        p > 0 === upIsGood ? "text-[#0e8a5f]" : "text-ondel",
        className,
      )}
      title={`Periode sebelumnya: ${nf.format(before)}`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {Math.abs(p)}%
    </span>
  );
}

// ---------------- Issue filters ----------------

/** Narrow the analysis to one issue: field or category, status, urgency. */
export function IssueFilters({ issue }: { issue: Issue }) {
  const { get, set } = issue;
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });
  const groups = useMemo(() => {
    const all = categories.data ?? [];
    return all
      .filter((c) => c.parentId === null)
      .map((root) => ({ root, fields: all.filter((c) => c.parentId === root.id) }));
  }, [categories.data]);
  const any = !!(get("category") || get("status") || get("urgency"));
  const urgent = get("urgency") === "high";

  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] print:hidden">
      <span className="hidden items-center gap-1.5 pl-1 text-sm font-bold text-malam lg:inline-flex">
        <Sparkles className="size-4 text-emas" aria-hidden="true" /> Dalami isu
      </span>
      <div className="w-64 max-w-full">
        <Select
          aria-label="Bidang atau kategori"
          value={get("category")}
          onChange={(e) => set({ category: e.target.value })}
        >
          <option value="">Semua bidang & kategori</option>
          {groups.map(({ root, fields }) => (
            <optgroup key={root.id} label={root.name}>
              <option value={root.id}>Semua {root.name}</option>
              {fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>
      <fieldset className="flex max-w-full min-w-0 gap-1 overflow-x-auto rounded-xl bg-krem/70 p-1 [scrollbar-width:none]">
        <legend className="sr-only">Status</legend>
        {STATUS_FILTERS.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={get("status") === t.value}
            onClick={() => set({ status: t.value })}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-bold whitespace-nowrap transition",
              get("status") === t.value
                ? "bg-malam text-white shadow-sm"
                : "text-malam/75 hover:text-malam",
            )}
          >
            {t.label}
          </button>
        ))}
      </fieldset>
      <button
        type="button"
        aria-pressed={urgent}
        onClick={() => set({ urgency: urgent ? "" : "high" })}
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold whitespace-nowrap transition",
          urgent
            ? "bg-ondel text-white"
            : "bg-ondel/[0.06] text-ondel ring-1 ring-ondel/30 hover:bg-ondel/10",
        )}
      >
        <Zap className="size-4" aria-hidden="true" /> Hanya mendesak
      </button>
      {any && (
        <button
          type="button"
          onClick={() => set({ category: "", status: "", urgency: "" })}
          className="ml-auto inline-flex items-center gap-1.5 px-2 text-sm font-bold text-ondel hover:underline"
        >
          <RotateCcw className="size-4" aria-hidden="true" /> Semua isu
        </button>
      )}
    </div>
  );
}

// ---------------- KPI row ----------------

type Kpi = {
  label: string;
  value: number;
  /** Shown instead of the number (e.g. "4 jam"). */
  text?: string;
  before?: number | null;
  upIsGood?: boolean;
  icon: LucideIcon;
  tone: string;
  note?: string;
};

export function KpiRow({ data }: { data: Analysis }) {
  const p = data.previous;
  const decided = data.status.accepted + data.status.rejected;
  const items: Kpi[] = [
    {
      label: "Laporan",
      value: data.total,
      before: p?.total,
      icon: FileText,
      tone: "from-[#1d4fd7] to-[#3d7bf0]",
    },
    {
      label: "Diterima",
      value: data.status.accepted,
      before: p?.accepted,
      icon: Sparkles,
      tone: "from-[#0e9f6e] to-[#2fc28a]",
      note: decided ? `${pct(data.status.accepted, decided)}% dari yang diputuskan` : undefined,
    },
    {
      label: "Mendesak",
      value: data.urgency.high,
      before: p?.high,
      upIsGood: false,
      icon: Siren,
      tone: "from-[#d92d3a] to-[#f2575f]",
      note: data.total ? `${pct(data.urgency.high, data.total)}% dari laporan` : undefined,
    },
    {
      label: "Pelapor aktif",
      value: data.kpis.reporters,
      before: p?.reporters,
      icon: Users,
      tone: "from-[#7a3fe0] to-[#a06cf5]",
      note: data.kpis.newReporters
        ? `${nf.format(data.kpis.newReporters)} pelapor baru`
        : undefined,
    },
    {
      label: "Median waktu tinjau",
      value: data.kpis.medianHours ?? 0,
      text: hoursText(data.kpis.medianHours),
      before: null,
      icon: Timer,
      tone: "from-[#ef8a00] to-[#f8b52c]",
      note:
        p?.medianHours != null && data.kpis.medianHours != null
          ? `sebelumnya ${hoursText(p.medianHours)}`
          : undefined,
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {items.map((k, i) => (
        <motion.div
          key={k.label}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="group relative overflow-hidden rounded-3xl bg-white p-5 shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07] transition hover:-translate-y-0.5"
        >
          <k.icon
            className={cn(
              "absolute -right-3 -bottom-3 size-20 text-malam/[0.04] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6",
            )}
            aria-hidden="true"
          />
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "grid size-9 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm",
                k.tone,
              )}
            >
              <k.icon className="size-[18px]" aria-hidden="true" />
            </span>
            <p className="text-sm font-bold text-tinta/75">{k.label}</p>
          </div>
          <p className="mt-3 flex items-baseline gap-2 text-3xl font-extrabold tracking-tight text-malam tabular-nums">
            {k.text ?? <AnimatedNumber value={k.value} />}
            <Delta now={k.value} before={k.before} upIsGood={k.upIsGood} className="text-sm" />
          </p>
          <p className="mt-1 h-4 truncate text-xs text-tinta/65">
            {k.note ?? (p ? "vs periode sebelumnya" : "sepanjang waktu")}
          </p>
        </motion.div>
      ))}
    </div>
  );
}

// ---------------- Trend per field ----------------

/** Stacked columns: the five biggest fields, the rest as "Lainnya". */
export function FieldTrend({ data }: { data: Analysis }) {
  const top = data.fields.filter((f) => f.code !== "-").slice(0, 5);
  const keys = top.map((f) => f.code);
  const rows = useMemo(() => {
    const byStart = new Map<string, Record<string, number>>();
    for (const r of data.fieldTrend) {
      const row = byStart.get(r.start) ?? {};
      const key = keys.includes(r.code) ? r.code : "other";
      row[key] = (row[key] ?? 0) + r.count;
      byStart.set(r.start, row);
    }
    return data.trend.points.map((p) => ({
      label: bucketLabel(p.start, data.trend.bucket),
      ...Object.fromEntries([...keys, "other"].map((k) => [k, 0])),
      ...byStart.get(p.start),
    }));
  }, [data, keys]);
  const others = data.total - top.reduce((a, f) => a + f.count, 0);
  if (!data.total) return <Empty />;
  const series = [
    ...top.map((f, i) => ({ key: f.code, name: f.name, color: SERIES[i] ?? NEUTRAL })),
    ...(others > 0 ? [{ key: "other", name: "Lainnya", color: NEUTRAL }] : []),
  ];
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%" debounce={200}>
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "var(--chart-grid)" }}
            tick={{ fill: "#6b6b7b", fontSize: 12 }}
            minTickGap={16}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#6b6b7b", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "rgb(11 23 54 / 0.05)" }}
            contentStyle={{
              borderRadius: 12,
              border: "none",
              boxShadow: "0 10px 30px -12px rgba(11,23,54,.4)",
              fontSize: 13,
            }}
          />
          <Legend
            // Biggest field first, as in the stack; recharts would sort by name.
            itemSorter={(item) => series.findIndex((s) => s.key === item.dataKey)}
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(v) => <span className="text-tinta/80">{v}</span>}
          />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.name}
              stackId="f"
              fill={s.color}
              stroke="var(--chart-gap)"
              strokeWidth={1}
              radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
              maxBarSize={36}
              animationDuration={700}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------- Rhythm (weekday × hour) ----------------

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

/** When incidents happen: weekday rows, hour columns, darker = more. */
export function RhythmCard({ data }: { data: Analysis }) {
  const cells = new Map(data.rhythm.map((r) => [`${r.dow}-${r.hour}`, r.count]));
  const max = Math.max(1, ...data.rhythm.map((r) => r.count));
  const peak = data.rhythm.reduce<(typeof data.rhythm)[number] | null>(
    (a, r) => (!a || r.count > a.count ? r : a),
    null,
  );
  const byDay = DAYS.map((_, d) =>
    data.rhythm.filter((r) => r.dow === d + 1).reduce((a, r) => a + r.count, 0),
  );
  const busiest = byDay.indexOf(Math.max(...byDay));
  const byHour = HOURS.map((h) =>
    data.rhythm.filter((r) => r.hour === h).reduce((a, r) => a + r.count, 0),
  );
  const night = byHour
    .slice(18)
    .concat(byHour.slice(0, 6))
    .reduce((a, b) => a + b, 0);

  return (
    <Card
      icon={Clock3}
      title="Pola waktu kejadian"
      subtitle="Kapan kejadian dilaporkan terjadi (WIB). Makin gelap, makin sering."
    >
      {!data.total ? (
        <Empty />
      ) : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <Fact
              label="Paling rawan"
              value={peak ? `${DAYS[peak.dow - 1]}, ${String(peak.hour).padStart(2, "0")}.00` : "-"}
            />
            <Fact label="Hari tersibuk" value={DAYS[busiest] ?? "-"} />
            <Fact label="Malam (18.00-06.00)" value={`${pct(night, data.total) ?? 0}%`} />
          </div>
          <div className="scroll-quiet overflow-x-auto">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-[2.5rem_repeat(24,minmax(0,1fr))] gap-[3px]">
                <span />
                {HOURS.map((h) => (
                  <span
                    key={h}
                    className="text-center text-[10px] font-semibold text-tinta/50 tabular-nums"
                  >
                    {h % 3 === 0 ? String(h).padStart(2, "0") : ""}
                  </span>
                ))}
                {DAYS.map((d, di) => (
                  <RhythmRow key={d} day={d} dow={di + 1} cells={cells} max={max} />
                ))}
              </div>
              <div className="mt-3 flex items-center justify-end gap-2 text-xs text-tinta/60">
                Jarang
                {[0.15, 0.35, 0.55, 0.75, 1].map((a) => (
                  <span
                    key={a}
                    className="size-3 rounded-[3px]"
                    style={{ background: `rgb(37 125 224 / ${a})` }}
                  />
                ))}
                Sering
              </div>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

function RhythmRow({
  day,
  dow,
  cells,
  max,
}: {
  day: string;
  dow: number;
  cells: Map<string, number>;
  max: number;
}) {
  return (
    <>
      <span className="self-center text-xs font-bold text-tinta/70">{day}</span>
      {HOURS.map((h) => {
        const v = cells.get(`${dow}-${h}`) ?? 0;
        return (
          <motion.span
            key={h}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: (dow * 24 + h) * 0.002, duration: 0.3 }}
            title={`${day} ${String(h).padStart(2, "0")}.00: ${v} kejadian`}
            className="aspect-square rounded-[4px] bg-krem-2/60 transition-transform hover:scale-125"
            style={{ background: heat(v, max) }}
          />
        );
      })}
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-krem/60 px-4 py-3">
      <p className="text-xs font-bold text-tinta/60">{label}</p>
      <p className="mt-0.5 text-lg font-extrabold text-malam">{value}</p>
    </div>
  );
}

// ---------------- Regions ----------------

const LEVEL_NAME = { kota: "Kota/Kab.", kecamatan: "Kecamatan", kelurahan: "Kelurahan" };

/** Every region one level down, with change; click to go deeper, or open its reports. */
export function RegionsCard({ data, issue }: { data: Analysis; issue: Issue }) {
  const global = useGlobalFilters();
  const scope = staffRegionScope(useStaff());
  const open = useOpenReports(issue);
  const [all, setAll] = useState(false);
  const rows = data.regions.rows;
  const shown = all ? rows : rows.slice(0, 10);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const here = global.shownRegion;
  const deeper = data.regions.level !== "kelurahan";
  const up =
    here && here.length > scope.length
      ? regionAt(here, here.length === 13 ? 8 : here.length === 8 ? 5 : 0)
      : null;

  return (
    <Card
      icon={MapPin}
      title={`Per ${LEVEL_NAME[data.regions.level].toLowerCase()}`}
      subtitle={`${rows.length} wilayah di ${shortRegion(data.scope.name)}. ${deeper ? "Klik untuk mendalami." : ""}`}
      action={
        up !== null && (
          <button
            type="button"
            onClick={() => global.setRegion(up)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-malam ring-1 ring-malam/15 hover:bg-white print:hidden"
          >
            <CornerLeftUp className="size-3.5" aria-hidden="true" /> Naik satu tingkat
          </button>
        )
      }
    >
      {!rows.length ? (
        <Empty />
      ) : (
        <>
          <ul className="space-y-1">
            {shown.map((r, i) => {
              const real = r.code !== "-";
              return (
                <li key={r.code} className="group flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!real || !deeper}
                    onClick={() => global.setRegion(r.code)}
                    className="min-w-0 flex-1 rounded-xl px-2 py-1.5 text-left transition enabled:hover:bg-krem/70"
                  >
                    <span className="mb-1 flex items-center gap-2 text-sm">
                      <span
                        className={cn(
                          "truncate font-semibold",
                          real ? "text-malam" : "text-tinta/60 italic",
                        )}
                      >
                        {real ? shortRegion(r.name) : r.name}
                      </span>
                      {r.high > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-ondel/10 px-1.5 text-[11px] font-bold text-ondel">
                          <Siren className="size-3" aria-hidden="true" />
                          {r.high}
                        </span>
                      )}
                      <span className="ml-auto flex items-center gap-2">
                        <Delta now={r.count} before={r.previous} upIsGood={false} />
                        <span className="w-8 text-right font-bold text-malam tabular-nums">
                          {nf.format(r.count)}
                        </span>
                      </span>
                    </span>
                    <span className="block h-2 overflow-hidden rounded-full bg-krem-2/60">
                      <motion.span
                        className="block h-full rounded-full"
                        style={{ background: real ? "var(--chart-ink)" : NEUTRAL }}
                        initial={{ width: 0 }}
                        animate={{ width: `${(r.count / max) * 100}%` }}
                        transition={{ duration: 0.7, delay: i * 0.03, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </span>
                  </button>
                  {real && (
                    <button
                      type="button"
                      onClick={() => {
                        global.setRegion(r.code);
                        open();
                      }}
                      title={`Laporan di ${shortRegion(r.name)}`}
                      aria-label={`Lihat laporan di ${shortRegion(r.name)}`}
                      className="rounded-lg p-1.5 text-tinta/50 opacity-0 transition group-hover:opacity-100 hover:bg-malam/5 hover:text-malam focus-visible:opacity-100 print:hidden"
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </button>
                  )}
                  {real && deeper && (
                    <ChevronRight
                      className="size-4 shrink-0 text-tinta/35 print:hidden"
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}
          </ul>
          {rows.length > 10 && (
            <button
              type="button"
              onClick={() => setAll((v) => !v)}
              className="mt-3 text-sm font-bold text-malam hover:underline print:hidden"
            >
              {all ? "Tampilkan 10 teratas" : `Tampilkan semua ${rows.length} wilayah`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

// ---------------- Field × region matrix ----------------

/** Which issue concentrates where: up to 8 regions × 6 fields, darker = more. */
export function MatrixCard({ data, issue }: { data: Analysis; issue: Issue }) {
  const global = useGlobalFilters();
  const open = useOpenReports(issue);
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });
  const regions = data.regions.rows.filter((r) => r.code !== "-").slice(0, 8);
  const fields = data.fields.filter((f) => f.code !== "-").slice(0, 5);
  const cell = new Map(data.matrix.map((m) => [`${m.region}|${m.field}`, m.count]));
  const max = Math.max(
    1,
    ...regions.flatMap((r) => fields.map((f) => cell.get(`${r.code}|${f.code}`) ?? 0)),
  );
  const idOf = (code: string) => categories.data?.find((c) => c.code === code)?.id ?? "";

  return (
    <Card
      icon={Grid3x3}
      title="Isu × wilayah"
      subtitle="Lima bidang terbesar di tiap wilayah. Klik sel untuk melihat laporannya."
      flush
    >
      {regions.length < 1 || fields.length < 1 ? (
        <div className="p-6">
          <Empty />
        </div>
      ) : (
        <div className="scroll-quiet overflow-x-auto p-5">
          <table className="w-full min-w-[480px] table-fixed border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th className="w-32" />
                {fields.map((f, i) => (
                  <th key={f.code} className="px-1 pb-1 text-left align-bottom">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-tinta/75">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: SERIES[i] }}
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2">{f.name}</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {regions.map((r) => (
                <tr key={r.code}>
                  <th className="pr-2 text-left text-xs leading-tight font-bold text-malam">
                    {shortRegion(r.name)}
                  </th>
                  {fields.map((f) => {
                    const v = cell.get(`${r.code}|${f.code}`) ?? 0;
                    const strong = v / max > 0.55;
                    return (
                      <td key={f.code} className="p-0">
                        <button
                          type="button"
                          disabled={!v}
                          onClick={() => {
                            global.setRegion(r.code);
                            open({ category: idOf(f.code) });
                          }}
                          title={`${shortRegion(r.name)} · ${f.name}: ${v}`}
                          className={cn(
                            "h-10 w-full rounded-lg bg-krem-2/50 text-sm font-bold tabular-nums transition enabled:hover:ring-2 enabled:hover:ring-emas",
                            strong ? "text-white" : "text-malam",
                            !v && "text-tinta/25",
                          )}
                          style={{ background: heat(v, max) }}
                        >
                          {v || "·"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ---------------- Quality per field ----------------

/** Per field: volume and change, how many are accepted or rejected, urgent, review speed. */
export function FieldsTable({ data, issue }: { data: Analysis; issue: Issue }) {
  const open = useOpenReports(issue);
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });
  const idOf = (code: string) => categories.data?.find((c) => c.code === code)?.id ?? "";
  const top = data.fields.filter((f) => f.code !== "-").map((f) => f.code);
  return (
    <Card
      icon={FileText}
      title="Kualitas & respons per bidang"
      subtitle="Klik bidang untuk melihat laporannya"
      flush
    >
      {!data.fields.length ? (
        <div className="p-6">
          <Empty />
        </div>
      ) : (
        <div className="scroll-quiet overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs font-bold text-tinta/65 [&_th]:bg-[#eef1f7] [&_th]:px-4 [&_th]:py-2.5">
                <th>Bidang</th>
                <th className="text-right">Laporan</th>
                <th className="text-right">Perubahan</th>
                <th>Diterima / ditolak</th>
                <th className="text-right">Mendesak</th>
                <th className="text-right">Median tinjau</th>
              </tr>
            </thead>
            <tbody>
              {data.fields.map((f) => {
                const decided = f.accepted + f.rejected;
                const i = top.indexOf(f.code);
                return (
                  <tr
                    key={f.code}
                    className="border-t border-malam/[0.06] transition hover:bg-krem/50"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={f.code === "-"}
                        onClick={() => open({ category: idOf(f.code) })}
                        className="flex items-center gap-2 text-left font-semibold text-malam enabled:hover:underline"
                      >
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: i >= 0 && i < 6 ? SERIES[i] : NEUTRAL }}
                          aria-hidden="true"
                        />
                        {f.name}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-malam tabular-nums">
                      {nf.format(f.count)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {f.previous === null ? (
                        <span className="text-tinta/40">-</span>
                      ) : (
                        <Delta now={f.count} before={f.previous} upIsGood={false} />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {decided ? (
                        <div className="flex items-center gap-2">
                          <div className="flex h-2 w-28 gap-[2px] overflow-hidden rounded-full bg-krem-2/60">
                            <span
                              className="h-full bg-[#0aac23]"
                              style={{ width: `${(f.accepted / decided) * 100}%` }}
                            />
                            <span
                              className="h-full bg-[#dc3c3d]"
                              style={{ width: `${(f.rejected / decided) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs text-tinta/75 tabular-nums">
                            {pct(f.accepted, decided)}% / {pct(f.rejected, decided)}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-tinta/50">belum diputuskan</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {f.high ? (
                        <span className="font-bold text-ondel">{f.high}</span>
                      ) : (
                        <span className="text-tinta/40">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-tinta/80 tabular-nums">
                      {hoursText(f.medianHours)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ---------------- Community ----------------

/** The pelapor behind the reports: how many, how many new, gender, the most active. */
export function CommunityCard({ data }: { data: Analysis }) {
  const per = data.kpis.reporters ? data.total / data.kpis.reporters : 0;
  return (
    <Card icon={Users} title="Komunitas pelapor" subtitle="Siapa yang melapor pada periode ini">
      <div className="grid grid-cols-3 gap-3">
        <Fact label="Aktif" value={nf.format(data.kpis.reporters)} />
        <Fact label="Baru" value={nf.format(data.kpis.newReporters)} />
        <Fact label="Laporan / pelapor" value={per ? per.toFixed(1).replace(".", ",") : "-"} />
      </div>
      <p className="mt-5 mb-2 text-xs font-bold text-tinta/65">Jenis kelamin pelapor</p>
      <SegmentBar
        segments={[
          { key: "m", label: "Laki-laki", count: data.gender.male, color: SERIES[0] ?? NEUTRAL },
          { key: "f", label: "Perempuan", count: data.gender.female, color: SERIES[1] ?? NEUTRAL },
          { key: "u", label: "Tidak diisi", count: data.gender.unknown, color: NEUTRAL },
        ]}
      />
      {data.topReporters.length > 0 && (
        <>
          <p className="mt-5 mb-2 flex items-center gap-1.5 text-xs font-bold text-tinta/65">
            <UserPlus className="size-3.5" aria-hidden="true" /> Paling aktif
          </p>
          <ol className="space-y-1">
            {data.topReporters.map((r, i) => (
              <li key={r.code}>
                <Link
                  href={`/admin/members/${r.code}`}
                  className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-krem/70"
                >
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-full text-xs font-extrabold",
                      i === 0 ? "bg-emas text-malam" : "bg-malam/[0.06] text-malam/70",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-malam">
                    {r.name}
                  </span>
                  <span className="text-xs text-tinta/65 tabular-nums">
                    {r.accepted}/{r.count} diterima
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}

/** Shown only on paper: what this printout covers. */
export function PrintHeader({ filters }: { filters: ReactNode }) {
  const printed = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
  return (
    <div className="hidden border-b-2 border-malam pb-3 text-sm text-tinta/80 print:block">
      <b className="text-malam">FKDM Provinsi DKI Jakarta</b> · {filters}
      <span className="float-right">Dicetak {printed} WIB</span>
    </div>
  );
}
