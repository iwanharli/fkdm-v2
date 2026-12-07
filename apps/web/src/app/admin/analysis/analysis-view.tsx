"use client";

import type { Analysis } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bot, CircleCheck, CircleX, Clock, Siren } from "lucide-react";
import { useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { BAR, RankedBars, SegmentBar, TrendChart } from "@/components/admin/charts";
import { PageHeader } from "@/components/admin/page-header";
import { PeriodPicker } from "@/components/admin/period-picker";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { nf, shortRegion } from "@/lib/format";
import type { PeriodDays } from "@/lib/periods";
import { cn } from "@/lib/utils";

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
  const me = useStaff();
  const [days, setDays] = useState<PeriodDays>(30);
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
        <PeriodPicker value={days} onChange={setDays} />
        <div>
          <Select
            aria-label="Wilayah"
            value={regionCode}
            onChange={(e) => setRegionCode(e.target.value)}
            className="w-auto py-2"
          >
            <option value="">Semua wilayah</option>
            {regions.data?.map((r) => (
              <option key={r.code} value={r.code}>
                {shortRegion(r.name)}
              </option>
            ))}
          </Select>
        </div>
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
              <TrendChart trend={data.trend} variant="area" />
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
