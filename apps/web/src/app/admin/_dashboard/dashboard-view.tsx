"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowRight, History, LineChart, Megaphone, PieChart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Donut, TrendLines } from "@/components/admin/charts";
import { PeriodMenu } from "@/components/admin/header-controls";
import { PageHeader } from "@/components/admin/page-header";
import { PeriodPicker } from "@/components/admin/period-picker";
import { RegionSelects } from "@/components/admin/region-selects";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { shortRegion } from "@/lib/format";
import type { PeriodDays } from "@/lib/periods";
import { ActivityList } from "./activity-list";
import { KpiTiles } from "./kpi-tiles";
import { LatestTable } from "./latest-table";

/** Report-list URL parameters for a region code (the list filters by city, district, village). */
function regionParams(code: string) {
  if (!code) return "";
  if (code.length <= 5) return `city=${code}`;
  const district = `city=${code.slice(0, 5)}&district=${code.slice(0, 8)}`;
  return code.length > 8 ? `${district}&village=${code}` : district;
}

export function DashboardView() {
  const [days, setDays] = useState<PeriodDays>(30);
  const [regionCode, setRegionCode] = useState("");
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
            <RegionSelects value={regionCode} onChange={setRegionCode} />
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
          <KpiTiles totals={data.totals} previous={data.previous} params={listParams} />

          <div className="grid gap-6 xl:grid-cols-3">
            <Card
              busy={busy}
              tone="navy"
              icon={LineChart}
              title="Tren laporan"
              className="xl:col-span-2"
              action={<PeriodPicker tone="navy" value={days} onChange={setDays} />}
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
