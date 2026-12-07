"use client";

import type { Dashboard } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleX, Clock, FileText, Siren } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { Empty, RankedBars, TrendChart } from "@/components/admin/charts";
import { PageHeader } from "@/components/admin/page-header";
import { PeriodPicker } from "@/components/admin/period-picker";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { ago, BUCKET_TEXT, nf, shortRegion } from "@/lib/format";
import type { PeriodDays } from "@/lib/periods";
import { cn } from "@/lib/utils";

const MotionLink = motion.create(Link);

function greeting() {
  const h = new Date().getHours();
  if (h < 4) return "Selamat malam";
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 19) return "Selamat sore";
  return "Selamat malam";
}

export function DashboardView() {
  const me = useStaff();
  const [days, setDays] = useState<PeriodDays>(30);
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
        actions={<PeriodPicker value={days} onChange={setDays} />}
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
              subtitle={BUCKET_TEXT[data.trend.bucket]}
              className="xl:col-span-2"
            >
              <TrendChart trend={data.trend} variant="bar" />
            </Card>
            <Card title="Per wilayah" subtitle="Kota/kabupaten administrasi">
              <RankedBars
                rows={data.byCity.map((c) => ({ ...c, name: shortRegion(c.name) }))}
                empty={data.totals.total === 0}
              />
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

/** Each tile opens the report list filtered the same way, for the same period. */
function KpiTiles({ totals, days }: { totals: Dashboard["totals"]; days: PeriodDays }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {TILES.map((t, i) => {
        const Icon = t.icon;
        const query = [t.filter, days ? `days=${days}` : ""].filter(Boolean).join("&");
        return (
          <MotionLink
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
          </MotionLink>
        );
      })}
    </div>
  );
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
              {[r.categoryName, shortRegion(r.regionName), r.reporterName]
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
