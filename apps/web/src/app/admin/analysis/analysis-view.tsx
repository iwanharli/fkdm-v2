"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CircleCheck,
  CircleX,
  Clock,
  Layers,
  LineChart,
  ListChecks,
  Printer,
  Siren,
  Tags,
  TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { RankedBars, SegmentBar, TrendChart } from "@/components/admin/charts";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { useRegionLabel } from "@/components/admin/region-selects";
import { STATUS_FILTERS } from "@/components/report/status-badge";
import { AnalysisSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { nf, shortRegion } from "@/lib/format";
import { PERIODS } from "@/lib/periods";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import {
  CommunityCard,
  FieldsTable,
  FieldTrend,
  IssueFilters,
  KpiRow,
  MatrixCard,
  NEUTRAL,
  PrintHeader,
  RegionsCard,
  RhythmCard,
  SERIES,
} from "./analysis-parts";
import { AiCard, KeywordsCard } from "./insights";

const GRANULARITY = [
  { label: "Harian", value: "day" },
  { label: "Mingguan", value: "week" },
  { label: "Bulanan", value: "month" },
  { label: "Tahunan", value: "year" },
] as const;
type Granularity = (typeof GRANULARITY)[number]["value"];

// Status palette: good / warning / critical, always shown with an icon and a label.
const STATUS = { submitted: "#fbb315", accepted: "#0aac23", rejected: "#dc3c3d" };

/** Days in a custom range (an open start counts as one year). */
function rangeDays(from: string, to: string) {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : new Date(end.getTime() - 365 * 86_400_000);
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);
}

/** Two or more options as small pills (chart controls in a card's title bar). */
function Pills<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <fieldset className="flex gap-0.5 rounded-full bg-white p-1 ring-1 ring-malam/10 print:hidden">
      <legend className="sr-only">{label}</legend>
      {options.map((g) => (
        <button
          key={g.value}
          type="button"
          aria-pressed={value === g.value}
          onClick={() => onChange(g.value)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold transition",
            value === g.value
              ? "bg-malam text-white"
              : "text-tinta/65 hover:bg-malam/5 hover:text-malam",
          )}
        >
          {g.label}
        </button>
      ))}
    </fieldset>
  );
}

export function AnalysisView() {
  const filters = useGlobalFilters();
  const issue = useStoredFilters("admin.analysis");
  // Follows the period (as on the dashboard) until the person picks one.
  const [picked, setGranularity] = useState<Granularity | null>(null);
  const [split, setSplit] = useState<"total" | "field">("total");
  const region = useRegionLabel(filters.region).label;
  const days = filters.from || filters.to ? rangeDays(filters.from, filters.to) : filters.days;
  const granularity: Granularity =
    picked ?? (days === null ? "month" : days <= 31 ? "day" : days <= 180 ? "week" : "month");

  const query = useQuery({
    ...orpc.admin.analysis.queryOptions({
      input: {
        ...filters.query,
        granularity,
        categoryId: issue.get("category") || undefined,
        status: (issue.get("status") || undefined) as
          | "submitted"
          | "accepted"
          | "rejected"
          | undefined,
        urgency: issue.get("urgency") === "high" ? "high" : undefined,
      },
    }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });

  // What this view covers, in words (print header and subtitle).
  const period =
    filters.from || filters.to
      ? `${filters.from || "awal"} s.d. ${filters.to || "hari ini"}`
      : filters.days
        ? `${PERIODS.find((p) => p.days === filters.days)?.label ?? `${filters.days} hari`} terakhir`
        : "Semua waktu";
  const scopeWords = [
    region,
    period,
    categories.data?.find((c) => c.id === issue.get("category"))?.name,
    STATUS_FILTERS.find((s) => s.value && s.value === issue.get("status"))?.label,
    issue.get("urgency") === "high" ? "Hanya mendesak" : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <PageHeader
        title="Analisis laporan"
        subtitle={
          data
            ? `${nf.format(data.total)} laporan di ${shortRegion(data.scope.name)} pada periode ini`
            : "Pendalaman tren, pola, wilayah, dan komunitas laporan"
        }
        actions={
          <>
            <GlobalFilters />
            <button
              type="button"
              onClick={() => window.print()}
              title="Cetak atau simpan sebagai PDF"
              aria-label="Cetak atau simpan sebagai PDF"
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-malam shadow-sm ring-1 ring-malam/10 transition hover:ring-malam/25"
            >
              <Printer className="size-[18px]" aria-hidden="true" />
            </button>
          </>
        }
      />

      <div className="space-y-6">
        <IssueFilters issue={issue} />

        {!data ? (
          query.isError ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          ) : (
            <AnalysisSkeleton />
          )
        ) : (
          <div
            className={cn("space-y-6 transition-opacity", query.isPlaceholderData && "opacity-60")}
          >
            <PrintHeader filters={scopeWords} />
            <KpiRow data={data} />

            <div className="grid gap-6 xl:grid-cols-3">
              <Card
                icon={split === "total" ? LineChart : Layers}
                title={split === "total" ? "Tren laporan" : "Tren per bidang"}
                subtitle={split === "field" ? "Lima bidang terbesar, sisanya Lainnya" : undefined}
                className="xl:col-span-2"
                action={
                  <div className="flex flex-wrap gap-2">
                    <Pills
                      label="Tampilan tren"
                      value={split}
                      onChange={setSplit}
                      options={[
                        { value: "total", label: "Total" },
                        { value: "field", label: "Per bidang" },
                      ]}
                    />
                    <Pills
                      label="Satuan waktu"
                      value={granularity}
                      onChange={setGranularity}
                      options={GRANULARITY}
                    />
                  </div>
                }
              >
                {split === "total" ? (
                  <TrendChart trend={data.trend} variant="area" />
                ) : (
                  <FieldTrend data={data} />
                )}
              </Card>
              <AiCard summary={data.aiSummary} />
            </div>

            <div className="grid gap-6 md:grid-cols-3">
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
            </div>

            <div className="grid gap-6 xl:grid-cols-3">
              <div className="xl:col-span-2">
                <RhythmCard data={data} />
              </div>
              <CommunityCard data={data} />
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <RegionsCard data={data} issue={issue} />
              <MatrixCard data={data} issue={issue} />
            </div>

            <FieldsTable data={data} issue={issue} />

            <div className="grid gap-6 xl:grid-cols-2">
              <Card
                icon={BarChart3}
                title="Sub-kategori teratas"
                subtitle="10 kategori dengan laporan terbanyak"
              >
                <RankedBars rows={data.subCategories} withSwatch empty={data.total === 0} />
              </Card>
              <KeywordsCard keywords={data.keywords} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
