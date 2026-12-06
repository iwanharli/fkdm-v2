"use client";

import type { Dashboard } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleX, Clock, FileText, Inbox, Siren } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStaff } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge, UrgentBadge } from "@/components/admin/status-badge";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const PERIODS = [
  { label: "7 hari", days: 7 },
  { label: "30 hari", days: 30 },
  { label: "90 hari", days: 90 },
  { label: "12 bulan", days: 365 },
  { label: "Semua", days: null },
] as const;

const BAR = "#1c2f63"; // single-series marks: one hue (malam-3)
const GRID = "#ece5d6";
const AXIS_TEXT = "#6b6b7b";

const nf = new Intl.NumberFormat("id-ID");

function greeting() {
  const h = new Date().getHours();
  return h < 4
    ? "Selamat malam"
    : h < 11
      ? "Selamat pagi"
      : h < 15
        ? "Selamat siang"
        : h < 19
          ? "Selamat sore"
          : "Selamat malam";
}

export function DashboardView() {
  const me = useStaff();
  const [days, setDays] = useState<number | null>(30);
  const query = useQuery({
    ...orpc.admin.dashboard.queryOptions({ input: { days } }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  return (
    <>
      <PageHeader
        eyebrow={`${greeting()}, ${me.name.split(" ")[0]}`}
        title="Ringkasan laporan"
        scope={data?.scope.name}
        actions={
          <fieldset className="-mx-1 flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-malam/10 [scrollbar-width:none]">
            <legend className="sr-only">Periode</legend>
            {PERIODS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setDays(p.days)}
                aria-pressed={days === p.days}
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
        }
      />

      {!data ? (
        <div className="flex h-80 items-center justify-center text-malam/60">
          {query.isError ? (
            "Data gagal dimuat. Muat ulang halaman."
          ) : (
            <Spinner className="size-7" />
          )}
        </div>
      ) : (
        // Refetch keeps the previous numbers on screen, dimmed, instead of flashing a loader.
        <div
          className={cn("space-y-6 transition-opacity", query.isPlaceholderData && "opacity-60")}
        >
          <KpiTiles totals={data.totals} days={days} />
          <div className="grid gap-6 xl:grid-cols-3">
            <Card
              title="Laporan masuk"
              subtitle={bucketText(data.trend.bucket)}
              className="xl:col-span-2"
            >
              <TrendChart trend={data.trend} />
            </Card>
            <Card title="Per wilayah" subtitle="Kota/kabupaten administrasi">
              <RankedBars rows={data.byCity} empty={data.totals.total === 0} />
            </Card>
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Per bidang / seksi" subtitle="Dikelompokkan menurut kategori">
              <RankedBars rows={data.byField} withSwatch empty={data.totals.total === 0} />
            </Card>
            <Card title="Laporan terbaru" subtitle="8 laporan terakhir pada periode ini">
              <LatestList reports={data.latest} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function bucketText(bucket: Dashboard["trend"]["bucket"]) {
  return bucket === "day" ? "Per hari" : bucket === "week" ? "Per minggu" : "Per bulan";
}

function Card({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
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
      <h2 className="font-extrabold text-malam">{title}</h2>
      {subtitle && <p className="text-xs text-tinta/55">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const TILES = [
  { key: "total", label: "Total laporan", icon: FileText, tone: "bg-malam text-emas", filter: "" },
  {
    key: "submitted",
    label: "Menunggu tinjauan",
    icon: Clock,
    tone: "bg-emas/20 text-[#8a5a00]",
    filter: "status=submitted",
  },
  {
    key: "accepted",
    label: "Diterima",
    icon: CircleCheck,
    tone: "bg-kelapa/15 text-[#1d6b4c]",
    filter: "status=accepted",
  },
  {
    key: "rejected",
    label: "Ditolak",
    icon: CircleX,
    tone: "bg-ondel/10 text-ondel-2",
    filter: "status=rejected",
  },
  {
    key: "urgentPending",
    label: "Mendesak, belum ditinjau",
    icon: Siren,
    tone: "bg-ondel text-white",
    filter: "status=submitted&urgency=high",
  },
] as const;

function KpiTiles({ totals, days }: { totals: Dashboard["totals"]; days: number | null }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {TILES.map((t, i) => {
        const Icon = t.icon;
        const query = [t.filter, days ? `days=${days}` : ""].filter(Boolean).join("&");
        return (
          <motion.a
            key={t.key}
            href={`/admin/reports${query ? `?${query}` : ""}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={cn(
              "block rounded-3xl bg-white p-5 ring-1 ring-malam/[0.07] transition hover:-translate-y-0.5 hover:ring-malam/25",
              i === 0 && "col-span-2 md:col-span-1",
            )}
          >
            <span
              className={cn("inline-flex size-10 items-center justify-center rounded-xl", t.tone)}
            >
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <p className="mt-4 text-3xl font-extrabold tracking-tight text-malam tabular-nums">
              {nf.format(totals[t.key])}
            </p>
            <p className="mt-1 text-sm text-tinta/60">{t.label}</p>
          </motion.a>
        );
      })}
    </div>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function bucketLabel(start: string, bucket: Dashboard["trend"]["bucket"], long = false) {
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const month = MONTHS[m - 1];
  if (bucket === "month") return long ? `${month} ${y}` : `${month} ${String(y).slice(2)}`;
  if (bucket === "week") return long ? `Minggu mulai ${d} ${month} ${y}` : `${d} ${month}`;
  return long ? `${d} ${month} ${y}` : `${d} ${month}`;
}

function TrendChart({ trend }: { trend: Dashboard["trend"] }) {
  const total = trend.points.reduce((a, p) => a + p.count, 0);
  if (!total) return <Empty />;
  const data = trend.points.map((p) => ({ ...p, label: bucketLabel(p.start, trend.bucket) }));
  return (
    <>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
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
              cursor={{ fill: "rgba(11,23,54,0.05)" }}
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
            <Bar dataKey="count" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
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

/** Ranked horizontal bars in one hue, value at the tip. */
function RankedBars({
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

const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
function ago(date: Date) {
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const daysAgo = Math.round(hours / 24);
  if (Math.abs(daysAgo) < 30) return rtf.format(daysAgo, "day");
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function LatestList({ reports }: { reports: Dashboard["latest"] }) {
  if (!reports.length) return <Empty />;
  return (
    <ul className="-mx-2 divide-y divide-malam/[0.06]">
      {reports.map((r) => (
        <li key={r.code}>
          <Link
            href={`/admin/reports/${r.code}`}
            className="block rounded-2xl px-2 py-3 transition hover:bg-krem/60"
          >
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={r.status} />
              {r.urgency === "high" && <UrgentBadge />}
              <span className="ml-auto font-mono text-xs text-tinta/45">{r.code}</span>
            </div>
            <p className="mt-2 line-clamp-1 font-bold text-malam">{r.title}</p>
            <p className="mt-0.5 line-clamp-1 text-xs text-tinta/55">
              {[r.categoryName, r.regionName.replace("Kota Administrasi ", ""), r.reporterName]
                .filter(Boolean)
                .join(" · ")}{" "}
              · {ago(r.createdAt)}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Empty() {
  return (
    <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-tinta/50">
      <Inbox className="size-8" aria-hidden="true" />
      <p className="text-sm">Belum ada laporan pada periode ini.</p>
    </div>
  );
}
