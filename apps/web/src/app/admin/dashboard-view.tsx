"use client";

import type { Dashboard } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CircleCheck,
  CircleX,
  Clock,
  Eye,
  FileText,
  History,
  LineChart,
  type LucideIcon,
  Megaphone,
  PieChart,
  Siren,
  Tag,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { Donut, Empty, TrendLines } from "@/components/admin/charts";
import { PeriodMenu } from "@/components/admin/header-controls";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/report/status-badge";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import { PERIODS, type PeriodDays } from "@/lib/periods";
import { cn } from "@/lib/utils";

const MotionLink = motion.create(Link);

/** Report-list URL parameters for a region code (the list filters by city, district, village). */
function regionParams(code: string) {
  if (!code) return "";
  if (code.length <= 5) return `city=${code}`;
  const district = `city=${code.slice(0, 5)}&district=${code.slice(0, 8)}`;
  return code.length > 8 ? `${district}&village=${code}` : district;
}

export function DashboardView() {
  const me = useStaff();
  const [days, setDays] = useState<PeriodDays>(30);
  const [regionCode, setRegionCode] = useState("");
  // Staff tied to a region choose among its children; others among Jakarta's cities.
  const parent = me.role !== "superadmin" && me.regionCode ? me.regionCode : "31";
  const regions = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: parent } }),
    staleTime: Infinity,
  });
  const query = useQuery({
    ...orpc.admin.dashboard.queryOptions({
      input: { days, regionCode: regionCode || undefined },
    }),
    placeholderData: keepPreviousData,
    // Live: refresh every 30 s while the tab is visible, and on returning to it.
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const data = query.data;
  // A filter change keeps the old numbers while the new ones load; only the data animates.
  const busy = query.isPlaceholderData;
  const listParams = [days ? `days=${days}` : "", regionParams(regionCode)].filter(Boolean);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Ringkasan aktivitas laporan FKDM ${data ? shortRegion(data.scope.name) : "Jakarta"}`}
        actions={
          <>
            {!!regions.data?.length && (
              <Select
                aria-label="Wilayah"
                value={regionCode}
                onChange={(e) => setRegionCode(e.target.value)}
                className="w-56 rounded-xl py-2.5 shadow-sm"
              >
                <option value="">
                  {parent === "31" ? "Seluruh Jakarta" : "Seluruh wilayah saya"}
                </option>
                {regions.data.map((r) => (
                  <option key={r.code} value={r.code}>
                    {shortRegion(r.name)}
                  </option>
                ))}
              </Select>
            )}
            <PeriodMenu value={days} onChange={setDays} />
          </>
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
        <div className="space-y-6">
          <KpiTiles totals={data.totals} previous={data.previous} params={listParams} busy={busy} />

          <div className="grid gap-6 xl:grid-cols-3">
            <Card
              busy={busy}
              tone="navy"
              icon={LineChart}
              title="Tren laporan"
              className="xl:col-span-2"
              action={<PeriodTabs value={days} onChange={setDays} />}
            >
              <TrendLines trend={data.trend} />
            </Card>
            <Card busy={busy} tone="navy" icon={PieChart} title="Kategori laporan">
              <Donut rows={data.byField} />
            </Card>
          </div>

          <div className="grid gap-6 2xl:grid-cols-[1.45fr_1fr]">
            <Card
              busy={busy}
              tone="navy"
              icon={Megaphone}
              title="Laporan terbaru"
              flush
              action={
                <SeeAll
                  href={`/admin/reports${listParams.length ? `?${listParams.join("&")}` : ""}`}
                />
              }
            >
              <LatestTable reports={data.latest} />
            </Card>
            <Card busy={busy} tone="navy" icon={History} title="Aktivitas terakhir">
              <ActivityList items={data.activity} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function SeeAll({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/90 hover:text-emas"
    >
      Lihat semua <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

/** Period tabs in the trend card's title bar; the same state as the header's period menu. */
function PeriodTabs({ value, onChange }: { value: PeriodDays; onChange: (d: PeriodDays) => void }) {
  return (
    <fieldset className="flex gap-0.5 rounded-full bg-white/10 p-1">
      <legend className="sr-only">Periode grafik</legend>
      {PERIODS.map((p) => (
        <button
          key={p.label}
          type="button"
          aria-pressed={value === p.days}
          onClick={() => onChange(p.days)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition",
            value === p.days ? "bg-emas text-malam" : "text-white/75 hover:text-white",
          )}
        >
          {p.label}
        </button>
      ))}
    </fieldset>
  );
}

type Tile = {
  key: keyof Dashboard["totals"];
  label: string;
  icon: LucideIcon;
  /** Title band gradient and the large faded icon colour. */
  band: string;
  ghost: string;
  filter: string;
  /** Whether a rise is good news (green) or something to watch (red). */
  upIsGood: boolean;
};

const TILES: Tile[] = [
  {
    key: "total",
    label: "Total laporan",
    icon: FileText,
    band: "from-[#1d4fd7] to-[#3d7bf0]",
    ghost: "text-[#3d7bf0]",
    filter: "",
    upIsGood: true,
  },
  {
    key: "submitted",
    label: "Menunggu tinjauan",
    icon: Clock,
    band: "from-[#ef8a00] to-[#f8b52c]",
    ghost: "text-[#f5a623]",
    filter: "status=submitted",
    upIsGood: false,
  },
  {
    key: "accepted",
    label: "Diterima",
    icon: CircleCheck,
    band: "from-[#0e9f6e] to-[#2fc28a]",
    ghost: "text-[#2fc28a]",
    filter: "status=accepted",
    upIsGood: true,
  },
  {
    key: "rejected",
    label: "Ditolak",
    icon: CircleX,
    band: "from-[#d92d3a] to-[#f2575f]",
    ghost: "text-[#f2575f]",
    filter: "status=rejected",
    upIsGood: false,
  },
  {
    key: "urgentPending",
    label: "Mendesak",
    icon: Siren,
    band: "from-[#7a3fe0] to-[#a06cf5]",
    ghost: "text-[#a06cf5]",
    filter: "status=submitted&urgency=high",
    upIsGood: false,
  },
];

function Change({
  now,
  before,
  upIsGood,
}: {
  now: number;
  before: number | null;
  upIsGood: boolean;
}) {
  if (before === null) return <p className="text-xs text-tinta/50">sepanjang waktu</p>;
  if (before === 0) {
    return (
      <p className="text-xs text-tinta/50">
        {now ? <b className="text-malam">+{nf.format(now)}</b> : "Tidak berubah"} dari periode
        sebelumnya
      </p>
    );
  }
  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct > 0 ? ArrowUp : ArrowDown;
  const good = pct === 0 ? null : pct > 0 === upIsGood;
  return (
    <p className="text-xs text-tinta/50">
      <span
        className={cn(
          "mr-1 inline-flex items-center gap-0.5 text-sm font-bold",
          good === null ? "text-tinta/60" : good ? "text-[#0e8a5f]" : "text-ondel",
        )}
      >
        {pct !== 0 && <Icon className="size-3.5" aria-hidden="true" />}
        {Math.abs(pct)}%
      </span>
      dari periode sebelumnya
    </p>
  );
}

/** Five KPIs; each opens the report list filtered the same way, for the same period and region. */
function KpiTiles({
  totals,
  previous,
  params,
  busy,
}: {
  totals: Dashboard["totals"];
  previous: Dashboard["previous"];
  params: string[];
  busy: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {TILES.map((t, i) => {
        const Icon = t.icon;
        const query = [t.filter, ...params].filter(Boolean).join("&");
        return (
          <MotionLink
            key={t.key}
            href={`/admin/reports${query ? `?${query}` : ""}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={cn(
              "group relative block overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.08)] ring-1 ring-malam/[0.07] transition hover:-translate-y-0.5 hover:shadow-lg",
              i === 0 && "col-span-2 md:col-span-1",
            )}
          >
            <div
              className={cn(
                "relative flex items-center gap-2.5 bg-gradient-to-r px-4 py-3 text-white",
                t.band,
              )}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20 ring-2 ring-white/40">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-tight font-bold">
                {t.label}
              </span>
              <span className="hidden size-7 shrink-0 items-center justify-center rounded-full bg-white/20 transition group-hover:translate-x-0.5 sm:flex">
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
              {busy && (
                <span
                  className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden"
                  aria-hidden="true"
                >
                  <span className="block h-full w-1/4 animate-card-busy rounded-full bg-white/80" />
                </span>
              )}
            </div>
            <div className="relative px-4 pt-3 pb-4">
              <Icon
                className={cn("absolute right-3 bottom-3 size-14 opacity-15", t.ghost)}
                aria-hidden="true"
              />
              <p className="text-4xl leading-tight font-extrabold text-malam tabular-nums">
                <AnimatedNumber value={totals[t.key]} />
              </p>
              <Change
                now={totals[t.key]}
                before={previous ? previous[t.key] : null}
                upIsGood={t.upIsGood}
              />
            </div>
          </MotionLink>
        );
      })}
    </div>
  );
}

function LatestTable({ reports }: { reports: Dashboard["latest"] }) {
  if (!reports.length) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[540px] text-left text-sm">
        <thead className="text-xs text-tinta/55">
          <tr className="border-b border-malam/[0.07]">
            <th className="py-3 pl-5 font-bold">No.</th>
            <th className="px-3 py-3 font-bold">Tanggal</th>
            <th className="px-3 py-3 font-bold">Kategori</th>
            <th className="px-3 py-3 font-bold">Lokasi</th>
            <th className="px-3 py-3 font-bold">Status</th>
            <th className="py-3 pr-5 text-center font-bold">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-malam/[0.05]">
          {reports.map((r, i) => (
            <motion.tr
              key={r.code}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.03 }}
              className="transition-colors hover:bg-krem/40"
            >
              <td className="py-3 pl-5 text-tinta/60 tabular-nums">{i + 1}</td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                <span className="block text-tinta/85">
                  {r.createdAt.toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <span className="block text-xs text-tinta/50">
                  {r.createdAt.toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </td>
              <td className="px-3 py-3">
                <span className="inline-flex max-w-40 items-center gap-1.5 rounded-full bg-[#eaf1ff] px-2.5 py-1 text-xs font-semibold text-[#1d4fd7]">
                  <Tag className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{r.categoryName ?? "Tanpa kategori"}</span>
                </span>
              </td>
              <td className="max-w-36 truncate px-3 py-3 text-tinta/80">
                {shortRegion(r.regionName)}
              </td>
              <td className="px-3 py-3">
                <StatusBadge status={r.status} />
              </td>
              <td className="py-3 pr-5 text-center">
                <Link
                  href={`/admin/reports/${r.code}`}
                  className="inline-flex size-8 items-center justify-center rounded-lg bg-malam text-white transition hover:bg-malam-3"
                  aria-label={`Buka laporan ${r.title}`}
                  title={r.title}
                >
                  <Eye className="size-4" aria-hidden="true" />
                </Link>
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Activity = Dashboard["activity"][number];

const ACTIVITY = {
  created: {
    text: "dibuat",
    badge: "Baru",
    tone: "bg-[#eaf1ff] text-[#1d4fd7]",
    dot: "bg-[#3d7bf0]",
  },
  accepted: {
    text: "diterima",
    badge: "Diterima",
    tone: "bg-kelapa/15 text-[#1d6b4c]",
    dot: "bg-kelapa",
  },
  rejected: {
    text: "ditolak",
    badge: "Ditolak",
    tone: "bg-ondel/10 text-ondel-2",
    dot: "bg-ondel",
  },
  submitted: {
    text: "dikembalikan ke antrean",
    badge: "Menunggu",
    tone: "bg-emas/20 text-[#8a5a00]",
    dot: "bg-emas",
  },
  comment: {
    text: "mendapat catatan",
    badge: "Catatan",
    tone: "bg-malam/[0.06] text-tinta/70",
    dot: "bg-tinta/40",
  },
  assigned: {
    text: "ditugaskan",
    badge: "Penugasan",
    tone: "bg-[#efe7ff] text-[#6a35c9]",
    dot: "bg-[#a06cf5]",
  },
  unassigned: {
    text: "dilepas dari petugas",
    badge: "Penugasan",
    tone: "bg-[#efe7ff] text-[#6a35c9]",
    dot: "bg-[#a06cf5]",
  },
};

const describe = (a: Activity) =>
  a.type === "status_changed" ? ACTIVITY[a.toStatus ?? "submitted"] : ACTIVITY[a.type];

function ActivityList({ items }: { items: Dashboard["activity"] }) {
  if (!items.length) return <Empty />;
  return (
    <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-malam/10">
      {items.map((a, i) => {
        const d = describe(a);
        return (
          <motion.li
            key={a.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: i * 0.03 }}
            className="relative flex gap-3 pl-6"
          >
            <span
              className={cn(
                "absolute top-1.5 left-0 size-[11px] rounded-full ring-2 ring-white",
                d.dot,
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <Link
                href={`/admin/reports/${a.reportCode}`}
                className="block truncate text-sm font-semibold text-malam hover:underline"
                title={a.reportTitle}
              >
                Laporan {a.reportCode} {d.text}
              </Link>
              <p className="truncate text-xs text-tinta/55">
                {ago(a.createdAt)}
                {a.actorName && ` · oleh ${a.actorName}`}
              </p>
            </div>
            <span
              className={cn(
                "h-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
                d.tone,
              )}
            >
              {d.badge}
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}
