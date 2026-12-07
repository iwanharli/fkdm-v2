"use client";

import type { Analysis } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bot, CircleCheck, CircleX, Clock, Siren } from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStaff } from "@/components/admin/admin-shell";
import { BAR, Empty, RankedBars, SegmentBar } from "@/components/admin/charts";
import { nf, shortRegion } from "@/components/admin/format";
import { PageHeader } from "@/components/admin/page-header";
import { inputClass, Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const PERIODS = [
  { label: "7 hari", days: 7 },
  { label: "30 hari", days: 30 },
  { label: "90 hari", days: 90 },
  { label: "12 bulan", days: 365 },
  { label: "Semua", days: null },
] as const;
const GRANULARITY = [
  { label: "Harian", value: "day" },
  { label: "Mingguan", value: "week" },
  { label: "Bulanan", value: "month" },
  { label: "Tahunan", value: "year" },
] as const;
type Granularity = (typeof GRANULARITY)[number]["value"];

// Categorical slots 1-3 from the validated reference palette (blue, orange, aqua).
const SERIES = ["#257de0", "#f47230", "#00b894"];
// Status palette: good / warning / critical, always shown with an icon and a label.
const STATUS = { submitted: "#fbb315", accepted: "#0aac23", rejected: "#dc3c3d" };
const NEUTRAL = "#b8bcc6";
const GRID = "#ece5d6";
const AXIS_TEXT = "#6b6b7b";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function bucketLabel(start: string, bucket: Granularity, long = false) {
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const month = MONTHS[m - 1];
  if (bucket === "year") return String(y);
  if (bucket === "month") return long ? `${month} ${y}` : `${month} ${String(y).slice(2)}`;
  if (bucket === "week") return long ? `Minggu mulai ${d} ${month} ${y}` : `${d} ${month}`;
  return long ? `${d} ${month} ${y}` : `${d} ${month}`;
}

const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230b1736' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};

export function AnalysisView() {
  const me = useStaff();
  const [days, setDays] = useState<number | null>(30);
  const [regionCode, setRegionCode] = useState("");
  const [granularity, setGranularity] = useState<Granularity>("day");

  // Staff tied to a region choose among its children; others among Jakarta's cities.
  const parent = me.role !== "superadmin" && me.regionCode ? me.regionCode : "31";
  const regions = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: parent } }),
    staleTime: Infinity,
  });

  const query = useQuery({
    ...orpc.admin.analysis.queryOptions({
      input: { days, regionCode: regionCode || undefined, granularity },
    }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  return (
    <>
      <PageHeader eyebrow="Analisis" title="Analisis laporan" scope={data?.scope.name} />

      {/* Filters scope everything below them. */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <fieldset className="flex max-w-full min-w-0 gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-malam/10 [scrollbar-width:none]">
          <legend className="sr-only">Periode</legend>
          {PERIODS.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={days === p.days}
              onClick={() => setDays(p.days)}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition",
                days === p.days
                  ? "bg-malam text-white"
                  : "text-tinta/65 hover:bg-malam/5 hover:text-malam",
              )}
            >
              {p.label}
            </button>
          ))}
        </fieldset>
        <label>
          <span className="sr-only">Wilayah</span>
          <select
            value={regionCode}
            onChange={(e) => setRegionCode(e.target.value)}
            style={chevron}
            className={cn(
              inputClass,
              "w-auto appearance-none bg-[length:14px] bg-[right_0.75rem_center] bg-no-repeat py-2 pr-9 text-sm",
            )}
          >
            <option value="">Semua wilayah</option>
            {regions.data?.map((r) => (
              <option key={r.code} value={r.code}>
                {shortRegion(r.name)}
              </option>
            ))}
          </select>
        </label>
        {data && (
          <p className="text-sm text-tinta/60">
            <b className="text-malam">{nf.format(data.total)}</b> laporan
          </p>
        )}
      </div>

      {!data ? (
        <div className="flex h-80 items-center justify-center text-malam/60">
          {query.isError ? (
            "Data gagal dimuat. Muat ulang halaman."
          ) : (
            <Spinner className="size-7" />
          )}
        </div>
      ) : (
        <div
          className={cn("space-y-6 transition-opacity", query.isPlaceholderData && "opacity-60")}
        >
          <div className="grid gap-6 xl:grid-cols-3">
            <Card
              title="Tren laporan"
              className="xl:col-span-2"
              action={
                <div className="flex gap-1 rounded-full bg-krem p-1">
                  {GRANULARITY.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      aria-pressed={granularity === g.value}
                      onClick={() => setGranularity(g.value)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-bold transition",
                        granularity === g.value
                          ? "bg-white text-ondel shadow-sm"
                          : "text-tinta/55 hover:text-malam",
                      )}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              }
            >
              <TrendChart trend={data.trend} />
            </Card>
            <AiCard summary={data.aiSummary} />
          </div>

          <h2 className="pt-2 text-xs font-bold tracking-[0.25em] text-tinta/50 uppercase">
            Komposisi laporan
          </h2>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            <Card title="Status laporan">
              <SegmentBar
                segments={[
                  {
                    key: "s",
                    label: "Menunggu",
                    count: data.status.submitted,
                    color: STATUS.submitted,
                    icon: <Clock className="size-3.5 text-tinta/50" aria-hidden="true" />,
                  },
                  {
                    key: "a",
                    label: "Diterima",
                    count: data.status.accepted,
                    color: STATUS.accepted,
                    icon: <CircleCheck className="size-3.5 text-tinta/50" aria-hidden="true" />,
                  },
                  {
                    key: "r",
                    label: "Ditolak",
                    count: data.status.rejected,
                    color: STATUS.rejected,
                    icon: <CircleX className="size-3.5 text-tinta/50" aria-hidden="true" />,
                  },
                ]}
              />
            </Card>
            <Card title="Tingkat urgensi">
              <SegmentBar
                segments={[
                  { key: "n", label: "Biasa", count: data.urgency.normal, color: NEUTRAL },
                  {
                    key: "h",
                    label: "Mendesak",
                    count: data.urgency.high,
                    color: STATUS.rejected,
                    icon: <Siren className="size-3.5 text-tinta/50" aria-hidden="true" />,
                  },
                ]}
              />
            </Card>
            <Card title="Jenis laporan">
              <SegmentBar
                segments={data.reportType.slice(0, 3).map((t, i) => ({
                  key: t.code,
                  label: t.name,
                  count: t.count,
                  color: t.code === "-" ? NEUTRAL : (SERIES[i] ?? NEUTRAL),
                }))}
              />
            </Card>
            <Card title="Jenis kelamin pelapor">
              <SegmentBar
                segments={[
                  {
                    key: "m",
                    label: "Laki-laki",
                    count: data.gender.male,
                    color: SERIES[0] ?? BAR,
                  },
                  {
                    key: "f",
                    label: "Perempuan",
                    count: data.gender.female,
                    color: SERIES[1] ?? BAR,
                  },
                  { key: "u", label: "Tidak diisi", count: data.gender.unknown, color: NEUTRAL },
                ]}
              />
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Sub-kategori teratas" subtitle="10 kategori dengan laporan terbanyak">
              <RankedBars rows={data.subCategories} withSwatch empty={data.total === 0} />
            </Card>
            <Card title="Kecamatan teratas" subtitle="10 kecamatan dengan laporan terbanyak">
              <RankedBars rows={data.districts} empty={data.total === 0} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function Card({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-3xl bg-white p-6 ring-1 ring-malam/[0.07] shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-malam">{title}</h3>
          {subtitle && <p className="text-xs text-tinta/55">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function TrendChart({ trend }: { trend: Analysis["trend"] }) {
  const total = trend.points.reduce((a, p) => a + p.count, 0);
  if (!total) return <Empty />;
  const data = trend.points.map((p) => ({ ...p, label: bucketLabel(p.start, trend.bucket) }));
  return (
    <>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: GRID }}
              tick={{ fill: AXIS_TEXT, fontSize: 12 }}
              minTickGap={20}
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
                    <p className="text-lg font-extrabold tabular-nums">
                      {nf.format(p.count)} laporan
                    </p>
                    <p className="text-xs text-white/65">
                      {bucketLabel(p.start, trend.bucket, true)}
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke={BAR}
              strokeWidth={2}
              fill={BAR}
              fillOpacity={0.1}
              dot={data.length <= 31 ? { r: 4, fill: BAR, stroke: "#fff", strokeWidth: 2 } : false}
              activeDot={{ r: 5, fill: BAR, stroke: "#fff", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-tinta/60 hover:text-malam">
          Lihat data
        </summary>
        <div className="mt-2 max-h-56 overflow-y-auto rounded-xl ring-1 ring-malam/10">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-krem text-xs text-tinta/60">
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

function AiCard({ summary }: { summary: Analysis["aiSummary"] }) {
  return (
    <section className="flex flex-col rounded-3xl bg-malam p-6 text-white">
      <h3 className="flex items-center gap-2 font-extrabold">
        <span className="flex size-9 items-center justify-center rounded-xl bg-emas text-malam">
          <Bot className="size-5" aria-hidden="true" />
        </span>
        Analisis AI mingguan
      </h3>
      {summary ? (
        <>
          <p className="mt-2 text-xs text-white/55">
            {summary.weekStart} s.d. {summary.weekEnd}
          </p>
          <p className="mt-4 flex-1 border-l-2 border-emas pl-4 text-sm leading-relaxed whitespace-pre-wrap text-white/85">
            {summary.summary}
          </p>
        </>
      ) : (
        <p className="mt-4 flex-1 text-sm leading-relaxed text-white/65">
          Ringkasan AI mingguan belum tersedia untuk wilayah ini. Ringkasan akan muncul setelah
          layanan analisis AI dijalankan.
        </p>
      )}
    </section>
  );
}
