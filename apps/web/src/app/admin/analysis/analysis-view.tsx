"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  CircleCheck,
  CircleX,
  Clock,
  LineChart,
  ListChecks,
  MapPin,
  Siren,
  Tags,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useState } from "react";
import { BAR, RankedBars, SegmentBar, TrendChart } from "@/components/admin/charts";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { AnalysisSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { nf, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AiCard, KeywordsCard } from "./insights";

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

export function AnalysisView() {
  const filters = useGlobalFilters();
  const [granularity, setGranularity] = useState<Granularity>("day");

  const query = useQuery({
    ...orpc.admin.analysis.queryOptions({ input: { ...filters.query, granularity } }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  return (
    <>
      <PageHeader
        title="Analisis laporan"
        subtitle={
          data
            ? `${nf.format(data.total)} laporan di ${shortRegion(data.scope.name)} pada periode ini`
            : "Pendalaman tren, komposisi, dan wilayah laporan"
        }
        actions={<GlobalFilters />}
      />

      {!data ? (
        query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <AnalysisSkeleton />
        )
      ) : (
        <div
          className={cn(
            "appear space-y-6 transition-opacity",
            query.isPlaceholderData && "opacity-60",
          )}
        >
          <div className="grid gap-6 xl:grid-cols-3">
            <Card
              icon={LineChart}
              title="Tren laporan"
              className="xl:col-span-2"
              action={
                <div className="flex gap-0.5 rounded-full bg-white p-1 ring-1 ring-malam/10">
                  {GRANULARITY.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      aria-pressed={granularity === g.value}
                      onClick={() => setGranularity(g.value)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-semibold transition",
                        granularity === g.value
                          ? "bg-malam text-white"
                          : "text-tinta/65 hover:bg-malam/5 hover:text-malam",
                      )}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              }
            >
              <TrendChart trend={data.trend} variant="area" />
            </Card>
            <AiCard summary={data.aiSummary} />
          </div>

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            <Card icon={ListChecks} title="Status laporan">
              <SegmentBar
                segments={[
                  {
                    key: "s",
                    label: "Menunggu",
                    count: data.status.submitted,
                    color: STATUS.submitted,
                    icon: <Clock className="size-3.5 text-tinta/70" aria-hidden="true" />,
                  },
                  {
                    key: "a",
                    label: "Diterima",
                    count: data.status.accepted,
                    color: STATUS.accepted,
                    icon: <CircleCheck className="size-3.5 text-tinta/70" aria-hidden="true" />,
                  },
                  {
                    key: "r",
                    label: "Ditolak",
                    count: data.status.rejected,
                    color: STATUS.rejected,
                    icon: <CircleX className="size-3.5 text-tinta/70" aria-hidden="true" />,
                  },
                ]}
              />
            </Card>
            <Card icon={TriangleAlert} title="Tingkat urgensi">
              <SegmentBar
                segments={[
                  { key: "n", label: "Biasa", count: data.urgency.normal, color: NEUTRAL },
                  {
                    key: "h",
                    label: "Mendesak",
                    count: data.urgency.high,
                    color: STATUS.rejected,
                    icon: <Siren className="size-3.5 text-tinta/70" aria-hidden="true" />,
                  },
                ]}
              />
            </Card>
            <Card icon={Tags} title="Jenis laporan">
              <SegmentBar
                segments={data.reportType.slice(0, 3).map((t, i) => ({
                  key: t.code,
                  label: t.name,
                  count: t.count,
                  color: t.code === "-" ? NEUTRAL : (SERIES[i] ?? NEUTRAL),
                }))}
              />
            </Card>
            <Card icon={Users} title="Jenis kelamin pelapor">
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
            <Card
              icon={Tags}
              title="Sub-kategori teratas"
              subtitle="10 kategori dengan laporan terbanyak"
            >
              <RankedBars rows={data.subCategories} withSwatch empty={data.total === 0} />
            </Card>
            <Card
              icon={MapPin}
              title="Kecamatan teratas"
              subtitle="10 kecamatan dengan laporan terbanyak"
            >
              <RankedBars rows={data.districts} empty={data.total === 0} />
            </Card>
          </div>

          <KeywordsCard keywords={data.keywords} />
        </div>
      )}
    </>
  );
}
