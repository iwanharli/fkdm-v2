"use client";

// Full-screen details of the command center panels. Each one loads its own, complete data (not
// the handful of rows that fit in the panel), so it reads on its own.

import { ALERTNESS_PARTS, type alertness, type Dashboard } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CircleGauge,
  Gauge as GaugeIcon,
  PieChart,
  Radio,
  Siren,
  Tags,
  TriangleAlert,
  Trophy,
} from "lucide-react";
import { ActivityList } from "@/app/admin/_dashboard/activity-list";
import { CategoryIcon } from "@/components/report/category-icon";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { orpc } from "@/lib/api";
import { ago, bucketLabel, dateTime, nf, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DetailModal, Donut, Gauge, LEVEL_STYLE, Lines, TrendChart, WELL } from "./cc-ui";

export type DetailKey =
  | "alertness"
  | "ranking"
  | "signals"
  | "spotlight"
  | "trend"
  | "status"
  | "feed"
  | "fields"
  | "review"
  | "activity";

type Query = { regionCode?: string; days: number | null; from?: string; to?: string };
type PerfRow = {
  code: string;
  name: string;
  total: number;
  decided: number;
  onTime: number;
  medianHours: number | null;
  waiting: number;
  late: number;
  reporters: number;
};
type Signal = {
  districtCode: string;
  districtName: string;
  cityName: string | null;
  fieldName: string;
  fieldColor: string | null;
  recent: number;
  weeklyAverage: number;
  level: "lonjakan" | "naik";
};

const META: Record<DetailKey, { title: string; icon: LucideIcon; tone: string }> = {
  alertness: {
    title: "Indeks kewaspadaan",
    icon: CircleGauge,
    tone: "text-[#1d4fd7] bg-[#eaf1ff]",
  },
  ranking: { title: "Kinerja per wilayah", icon: Trophy, tone: "text-[#8a5a00] bg-emas/20" },
  signals: { title: "Peringatan dini", icon: TriangleAlert, tone: "text-ondel bg-ondel/10" },
  spotlight: { title: "Laporan mendesak menunggu", icon: Siren, tone: "text-ondel bg-ondel/10" },
  trend: { title: "Tren laporan", icon: Activity, tone: "text-[#1d4fd7] bg-[#eaf1ff]" },
  status: { title: "Status laporan", icon: PieChart, tone: "text-[#1d6b4c] bg-kelapa/12" },
  feed: { title: "Laporan masuk", icon: Radio, tone: "text-[#1d4fd7] bg-[#eaf1ff]" },
  fields: { title: "Bidang laporan", icon: Tags, tone: "text-[#6a35c9] bg-[#efe7ff]" },
  review: { title: "Kinerja tinjau", icon: GaugeIcon, tone: "text-[#1d6b4c] bg-kelapa/12" },
  activity: { title: "Aktivitas petugas", icon: Activity, tone: "text-[#6a35c9] bg-[#efe7ff]" },
};

const TH = "px-3 py-2.5 text-left text-xs font-bold tracking-[0.1em] text-tinta/70 uppercase";
const TD = "px-3 py-2.5 text-sm text-malam";
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "-");
const hours = (h: number | null) =>
  h === null
    ? "-"
    : h < 1
      ? `${Math.max(1, Math.round(h * 60))} mnt`
      : h < 48
        ? `${Math.round(h)} jam`
        : `${Math.round(h / 24)} hari`;

function periodText(q: Query) {
  if (q.from || q.to) return `${q.from ?? "…"} s.d. ${q.to ?? "…"}`;
  return q.days ? `${q.days} hari terakhir` : "Semua waktu";
}

export function CommandDetail({
  detail,
  onClose,
  query,
  scope,
  index,
  dash,
  perf,
  perfLevel,
  signals,
  queue,
  sla,
  onReport,
  onRegion,
}: {
  detail: DetailKey;
  onClose: () => void;
  query: Query;
  scope: string;
  index: ReturnType<typeof alertness> | null;
  dash: Dashboard | undefined;
  perf: PerfRow[] | undefined;
  perfLevel: string | undefined;
  signals: Signal[] | undefined;
  queue: { urgent: number; normal: number; late: number } | undefined;
  sla: { high: number; normal: number } | undefined;
  onReport: (code: string) => void;
  onRegion: (code: string) => void;
}) {
  const meta = META[detail];
  const go = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <DetailModal
      icon={meta.icon}
      title={meta.title}
      tone={meta.tone}
      subtitle={`${scope} · ${periodText(query)}`}
      onClose={onClose}
    >
      {detail === "alertness" && (
        <AlertnessDetail index={index} dash={dash} signals={signals} queue={queue} />
      )}
      {detail === "ranking" && (
        <RegionTable rows={perf} level={perfLevel} onPick={(c) => go(() => onRegion(c))()} />
      )}
      {detail === "signals" && (
        <SignalsDetail signals={signals} onPick={(c) => go(() => onRegion(c))()} />
      )}
      {detail === "spotlight" && (
        <ReportsDetail query={query} urgentWaiting onPick={(c) => go(() => onReport(c))()} />
      )}
      {detail === "feed" && <ReportsDetail query={query} onPick={(c) => go(() => onReport(c))()} />}
      {detail === "trend" && <TrendDetail dash={dash} />}
      {detail === "status" && <StatusDetail dash={dash} />}
      {detail === "fields" && <FieldsDetail dash={dash} />}
      {detail === "review" && (
        <ReviewDetail
          dash={dash}
          queue={queue}
          sla={sla}
          rows={perf}
          onPick={(c) => go(() => onRegion(c))()}
        />
      )}
      {detail === "activity" && <ActivityDetail query={query} />}
    </DetailModal>
  );
}

/* ---------------------------------------------------------------- alertness */

function AlertnessDetail({
  index,
  dash,
  signals,
  queue,
}: {
  index: ReturnType<typeof alertness> | null;
  dash: Dashboard | undefined;
  signals: Signal[] | undefined;
  queue: { urgent: number; normal: number; late: number } | undefined;
}) {
  if (!index || !dash) return <Lines n={4} />;
  const t = dash.totals;
  const inputs: Record<string, string> = {
    urgent: `${nf.format(t.urgentPending)} laporan mendesak menunggu (10 poin per laporan)`,
    signals: `${nf.format(signals?.filter((s) => s.level === "lonjakan").length ?? 0)} lonjakan (12 poin) dan ${nf.format(signals?.filter((s) => s.level === "naik").length ?? 0)} kenaikan (5 poin)`,
    backlog: queue
      ? `${nf.format(queue.late)} dari ${nf.format(queue.urgent + queue.normal)} laporan menunggu sudah lewat tenggat`
      : "Hanya dihitung untuk admin dan superadmin",
    growth: dash.previous
      ? `${nf.format(t.total)} laporan, sebelumnya ${nf.format(dash.previous.total)} (naik 100% atau lebih = penuh)`
      : "Tidak ada periode pembanding",
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,360px)_1fr]">
      <div className="flex flex-col items-center">
        <Gauge score={index.score} level={index.level} className="max-w-[320px]" />
        <span
          className={cn(
            "-mt-4 rounded-lg px-5 py-1.5 text-base font-extrabold tracking-[0.2em] uppercase ring-2",
            LEVEL_STYLE[index.level].pill,
          )}
        >
          {LEVEL_STYLE[index.level].label}
        </span>
        <ul className="mt-6 w-full space-y-1.5 text-sm">
          {(["normal", "waspada", "siaga", "awas"] as const).map((l, i) => (
            <li key={l} className="flex items-center gap-2">
              <span
                className="size-2.5 rounded-full"
                style={{ background: LEVEL_STYLE[l].color }}
              />
              <span className="flex-1 font-semibold text-malam">{LEVEL_STYLE[l].label}</span>
              <span className="text-tinta/70 tabular-nums">
                {["0 – 24", "25 – 49", "50 – 74", "75 – 100"][i]}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-tinta/70">
          Indeks Kewaspadaan (IKW) merangkum empat hal yang dilihat petugas menjadi satu angka 0
          sampai 100. Setiap bagian punya batas, sehingga satu penyebab saja tidak bisa membuat
          indeks penuh.
        </p>
        {ALERTNESS_PARTS.map((part) => {
          const v = index.parts[part.key];
          return (
            <div key={part.key} className={cn(WELL, "p-4")}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-bold text-malam">{part.label}</span>
                <span className="text-xl font-extrabold text-malam tabular-nums">
                  {Math.round(v)}
                  <span className="text-sm font-semibold text-tinta/70"> / {part.max}</span>
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-malam/[0.06]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-kelapa via-emas to-ondel"
                  style={{ width: `${(v / part.max) * 100}%` }}
                />
              </div>
              <p className="mt-2 text-sm text-tinta/70">{inputs[part.key]}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- regions */

const LEVEL_NAME: Record<string, string> = {
  kota: "Kota",
  kecamatan: "Kecamatan",
  kelurahan: "Kelurahan",
};

function RegionTable({
  rows,
  level,
  onPick,
}: {
  rows: PerfRow[] | undefined;
  level: string | undefined;
  onPick: (code: string) => void;
}) {
  if (!rows) return <Lines n={6} />;
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...sorted.map((r) => r.total));
  return (
    <div className={cn(WELL, "overflow-x-auto")}>
      <table className="w-full min-w-[760px]">
        <thead className="border-b border-malam/[0.08]">
          <tr>
            <th className={cn(TH, "w-10")}>#</th>
            <th className={TH}>{LEVEL_NAME[level ?? ""] ?? "Wilayah"}</th>
            <th className={cn(TH, "text-right")}>Laporan</th>
            <th className={cn(TH, "text-right")}>Diputuskan</th>
            <th className={cn(TH, "text-right")}>Tepat waktu</th>
            <th className={cn(TH, "text-right")}>Median tinjau</th>
            <th className={cn(TH, "text-right")}>Menunggu</th>
            <th className={cn(TH, "text-right")}>Lewat tenggat</th>
            <th className={cn(TH, "text-right")}>Pelapor aktif</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr
              key={r.code}
              onClick={() => onPick(r.code)}
              className="cursor-pointer border-b border-malam/[0.05] transition last:border-0 hover:bg-malam/[0.04]"
            >
              <td className={cn(TD, "font-bold text-tinta/70")}>{i + 1}</td>
              <td className={TD}>
                <span className="font-bold">{shortRegion(r.name)}</span>
                <span className="mt-1 block h-1 w-40 overflow-hidden rounded-full bg-malam/[0.06]">
                  <span
                    className="block h-full rounded-full bg-gradient-to-r from-emas to-[#f97316]"
                    style={{ width: `${(r.total / max) * 100}%` }}
                  />
                </span>
              </td>
              <td className={cn(TD, "text-right font-extrabold tabular-nums")}>
                {nf.format(r.total)}
              </td>
              <td className={cn(TD, "text-right tabular-nums")}>{pct(r.decided, r.total)}</td>
              <td className={cn(TD, "text-right tabular-nums")}>{pct(r.onTime, r.decided)}</td>
              <td className={cn(TD, "text-right tabular-nums")}>{hours(r.medianHours)}</td>
              <td className={cn(TD, "text-right tabular-nums")}>{nf.format(r.waiting)}</td>
              <td className={cn(TD, "text-right font-bold tabular-nums", r.late && "text-ondel")}>
                {nf.format(r.late)}
              </td>
              <td className={cn(TD, "text-right tabular-nums")}>{nf.format(r.reporters)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-3 py-2.5 text-xs text-tinta/70">
        Klik satu baris untuk menelusuri wilayah itu di peta.
      </p>
    </div>
  );
}

function SignalsDetail({
  signals,
  onPick,
}: {
  signals: Signal[] | undefined;
  onPick: (code: string) => void;
}) {
  if (!signals) return <Lines n={4} />;
  if (!signals.length)
    return (
      <p className={cn(WELL, "p-6 text-center text-tinta/70")}>
        Situasi normal: tidak ada bidang yang dilaporkan jauh lebih sering dari biasanya dalam 7
        hari terakhir.
      </p>
    );
  return (
    <div className={cn(WELL, "overflow-x-auto")}>
      <table className="w-full min-w-[720px]">
        <thead className="border-b border-malam/[0.08]">
          <tr>
            <th className={TH}>Bidang</th>
            <th className={TH}>Kecamatan</th>
            <th className={cn(TH, "text-right")}>7 hari terakhir</th>
            <th className={cn(TH, "text-right")}>Rata-rata per minggu</th>
            <th className={cn(TH, "text-right")}>Kelipatan</th>
            <th className={TH}>Tingkat</th>
          </tr>
        </thead>
        <tbody>
          {signals.map((s) => (
            <tr
              key={`${s.districtCode}-${s.fieldName}`}
              onClick={() => onPick(s.districtCode)}
              className="cursor-pointer border-b border-malam/[0.05] transition last:border-0 hover:bg-malam/[0.04]"
            >
              <td className={TD}>
                <span className="flex items-center gap-2 font-bold">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ background: s.fieldColor ?? "#64748b" }}
                  />
                  {s.fieldName}
                </span>
              </td>
              <td className={TD}>
                {shortRegion(s.districtName)}
                {s.cityName && <span className="text-tinta/70"> · {shortRegion(s.cityName)}</span>}
              </td>
              <td className={cn(TD, "text-right font-extrabold tabular-nums")}>
                {nf.format(s.recent)}
              </td>
              <td className={cn(TD, "text-right tabular-nums")}>
                {s.weeklyAverage.toFixed(1).replace(".", ",")}
              </td>
              <td className={cn(TD, "text-right tabular-nums")}>
                {s.weeklyAverage
                  ? `${(s.recent / Math.max(s.weeklyAverage, 0.5)).toFixed(1).replace(".", ",")}×`
                  : "baru"}
              </td>
              <td className={TD}>
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-xs font-extrabold uppercase",
                    s.level === "lonjakan" ? "bg-ondel text-white" : "bg-emas/20 text-[#8a5a00]",
                  )}
                >
                  {s.level}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------------- reports */

function ReportsDetail({
  query,
  urgentWaiting = false,
  onPick,
}: {
  query: Query;
  urgentWaiting?: boolean;
  onPick: (code: string) => void;
}) {
  const list = useQuery(
    orpc.admin.reports.list.queryOptions({
      input: {
        ...query,
        ...(urgentWaiting ? { status: "submitted" as const, urgency: "high" as const } : {}),
        sort: "createdAt",
        desc: !urgentWaiting,
        page: 1,
        pageSize: 50,
      },
    }),
  );
  if (!list.data) return <Lines n={6} />;
  const items = list.data.items;
  if (!items.length)
    return (
      <p className={cn(WELL, "p-6 text-center text-tinta/70")}>
        {urgentWaiting
          ? "Tidak ada laporan mendesak yang menunggu."
          : "Belum ada laporan di wilayah dan periode ini."}
      </p>
    );
  return (
    <div className="space-y-2">
      <p className="text-sm text-tinta/70">
        {nf.format(list.data.total)} laporan
        {list.data.total > items.length &&
          `, ${nf.format(items.length)} ${urgentWaiting ? "terlama" : "terbaru"} ditampilkan`}
        . Klik untuk melihat di peta.
      </p>
      <ul className="grid gap-2 xl:grid-cols-2">
        {items.map((r) => (
          <li key={r.code}>
            <button
              type="button"
              onClick={() => onPick(r.code)}
              className={cn(
                WELL,
                "flex w-full items-start gap-3 p-3 text-left transition hover:ring-malam/20",
              )}
            >
              <CategoryIcon field={r.categoryField} color={r.categoryColor} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={r.status} />
                  {r.urgency === "high" && <UrgentBadge />}
                  <span className="font-mono text-xs text-tinta/70">{r.code}</span>
                  <span className="ml-auto text-xs text-tinta/70" title={dateTime(r.createdAt)}>
                    {ago(r.createdAt)}
                  </span>
                </span>
                <span className="mt-1 block font-bold text-malam">{r.title}</span>
                <span className="mt-0.5 line-clamp-2 block text-sm text-tinta/70">{r.excerpt}</span>
                <span className="mt-1 block text-xs text-tinta/70">
                  {[r.districtName, r.cityName]
                    .filter(Boolean)
                    .map((n) => shortRegion(n as string))
                    .join(" · ") || shortRegion(r.regionName)}
                  {r.categoryName && ` · ${r.categoryName}`} · {r.reporterName}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------- figures */

function TrendDetail({ dash }: { dash: Dashboard | undefined }) {
  if (!dash) return <Lines n={4} />;
  const pts = dash.trend.points;
  const idx = pts.length
    ? [
        0,
        Math.floor(pts.length / 4),
        Math.floor(pts.length / 2),
        Math.floor((3 * pts.length) / 4),
        pts.length - 1,
      ]
    : [];
  return (
    <div className="space-y-6">
      <div className={cn(WELL, "p-5")}>
        <TrendChart
          points={pts}
          height={220}
          labels={idx.map((n) => {
            const p = pts[n];
            return p ? bucketLabel(p.start, dash.trend.bucket) : "";
          })}
        />
      </div>
      <div className={cn(WELL, "overflow-x-auto")}>
        <table className="w-full">
          <thead className="border-b border-malam/[0.08]">
            <tr>
              <th className={TH}>Periode</th>
              <th className={cn(TH, "text-right")}>Masuk</th>
              <th className={cn(TH, "text-right")}>Diterima</th>
              <th className={cn(TH, "text-right")}>Porsi diterima</th>
            </tr>
          </thead>
          <tbody>
            {[...pts].reverse().map((p) => (
              <tr key={p.start} className="border-b border-malam/[0.05] last:border-0">
                <td className={TD}>{bucketLabel(p.start, dash.trend.bucket, true)}</td>
                <td className={cn(TD, "text-right font-bold tabular-nums")}>
                  {nf.format(p.count)}
                </td>
                <td className={cn(TD, "text-right tabular-nums")}>{nf.format(p.accepted)}</td>
                <td className={cn(TD, "text-right tabular-nums")}>{pct(p.accepted, p.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusDetail({ dash }: { dash: Dashboard | undefined }) {
  if (!dash) return <Lines n={3} />;
  const t = dash.totals;
  const p = dash.previous;
  const rows = [
    { label: "Menunggu", now: t.submitted, before: p?.submitted, color: "#f5b82e" },
    { label: "Diterima", now: t.accepted, before: p?.accepted, color: "#22a06b" },
    { label: "Ditolak", now: t.rejected, before: p?.rejected, color: "#dc2626" },
    {
      label: "Mendesak menunggu",
      now: t.urgentPending,
      before: p?.urgentPending,
      color: "#d62839",
    },
  ];
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[260px_1fr]">
      <Donut
        parts={rows.slice(0, 3).map((r) => ({ label: r.label, value: r.now, color: r.color }))}
        total={t.total}
        caption="Laporan"
        className="mx-auto size-[240px]"
      />
      <div className={cn(WELL, "overflow-x-auto")}>
        <table className="w-full">
          <thead className="border-b border-malam/[0.08]">
            <tr>
              <th className={TH}>Status</th>
              <th className={cn(TH, "text-right")}>Periode ini</th>
              <th className={cn(TH, "text-right")}>Porsi</th>
              <th className={cn(TH, "text-right")}>Periode sebelumnya</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-malam/[0.05] last:border-0">
                <td className={TD}>
                  <span className="flex items-center gap-2 font-bold">
                    <span className="size-2.5 rounded-sm" style={{ background: r.color }} />
                    {r.label}
                  </span>
                </td>
                <td className={cn(TD, "text-right text-lg font-extrabold tabular-nums")}>
                  {nf.format(r.now)}
                </td>
                <td className={cn(TD, "text-right tabular-nums")}>{pct(r.now, t.total)}</td>
                <td className={cn(TD, "text-right text-tinta/70 tabular-nums")}>
                  {r.before === undefined ? "-" : nf.format(r.before)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-3 py-2.5 text-xs text-tinta/70">
          Total {nf.format(t.total)} laporan di periode ini.
        </p>
      </div>
    </div>
  );
}

function FieldsDetail({ dash }: { dash: Dashboard | undefined }) {
  if (!dash) return <Lines n={4} />;
  const fields = dash.byField;
  const sum = fields.reduce((n, f) => n + f.count, 0);
  if (!fields.length)
    return <p className={cn(WELL, "p-6 text-center text-tinta/70")}>Belum ada laporan.</p>;
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {fields.map((f, i) => (
        <li key={f.code} className={cn(WELL, "flex items-center gap-4 p-4")}>
          <span className="w-6 text-center text-lg font-extrabold text-tinta/70">{i + 1}</span>
          <CategoryIcon field={f.code} color={f.color} size="lg" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate text-lg font-bold text-malam">{f.name}</span>
              <span className="text-2xl font-extrabold text-malam tabular-nums">
                {nf.format(f.count)}
              </span>
            </span>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-malam/[0.06]">
              <span
                className="block h-full rounded-full"
                style={{ width: pct(f.count, sum), background: f.color ?? "#64748b" }}
              />
            </span>
            <span className="mt-1 block text-sm text-tinta/70">
              {pct(f.count, sum)} dari semua laporan
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function ReviewDetail({
  dash,
  queue,
  sla,
  rows,
  onPick,
}: {
  dash: Dashboard | undefined;
  queue: { urgent: number; normal: number; late: number } | undefined;
  sla: { high: number; normal: number } | undefined;
  rows: PerfRow[] | undefined;
  onPick: (code: string) => void;
}) {
  if (!dash) return <Lines n={4} />;
  const t = dash.totals;
  const decided = t.accepted + t.rejected;
  const tiles = [
    {
      label: "Sudah diputuskan",
      value: pct(decided, t.total),
      note: `${nf.format(decided)} dari ${nf.format(t.total)} laporan periode ini`,
    },
    {
      label: "Mendesak menunggu",
      value: nf.format(queue?.urgent ?? t.urgentPending),
      note: sla ? `tenggat ${sla.high} jam` : "",
      red: true,
    },
    {
      label: "Biasa menunggu",
      value: nf.format(queue?.normal ?? t.submitted - t.urgentPending),
      note: sla ? `tenggat ${sla.normal} jam` : "",
    },
    {
      label: "Lewat tenggat",
      value: queue ? nf.format(queue.late) : "-",
      note: "antrean saat ini, semua periode",
      red: true,
    },
  ];
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className={cn(WELL, "p-4")}>
            <p className="text-xs font-bold tracking-[0.1em] text-tinta/70 uppercase">{x.label}</p>
            <p
              className={cn(
                "mt-1 text-4xl font-extrabold tabular-nums",
                x.red && x.value !== "0" ? "text-ondel" : "text-malam",
              )}
            >
              {x.value}
            </p>
            <p className="mt-1 text-sm text-tinta/70">{x.note}</p>
          </div>
        ))}
      </div>
      <RegionTable rows={rows} level={undefined} onPick={onPick} />
    </div>
  );
}

function ActivityDetail({ query }: { query: Query }) {
  const dash = useQuery(
    orpc.admin.dashboard.queryOptions({ input: { ...query, activityLimit: 60 } }),
  );
  if (!dash.data) return <Lines n={6} />;
  return (
    <div className="mx-auto max-w-3xl">
      <ActivityList items={dash.data.activity} />
    </div>
  );
}
