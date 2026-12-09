"use client";

import { SPIKE_BASELINE_WEEKS, SPIKE_WINDOW_DAYS } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, ShieldCheck, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { CategoryIcon } from "@/components/report/category-icon";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { nf, shortRegion } from "@/lib/format";
import { patchStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

/** Fields reported much more than usual in a district this week. */
export function EarlyWarningView() {
  const data = useQuery({ ...orpc.admin.earlyWarning.queryOptions(), refetchInterval: 5 * 60_000 });
  const filters = useGlobalFilters();
  const router = useRouter();
  const signals = data.data?.signals;

  return (
    <>
      <PageHeader
        title="Peringatan dini"
        subtitle={`Bidang yang dilaporkan jauh lebih sering dari biasanya per kecamatan: ${SPIKE_WINDOW_DAYS} hari terakhir dibanding rata-rata ${SPIKE_BASELINE_WEEKS} minggu sebelumnya`}
      />
      {data.isError ? (
        <ErrorState error={data.error} onRetry={() => data.refetch()} />
      ) : !signals ? (
        <ListSkeleton label="sinyal" count={4} />
      ) : !signals.length ? (
        <Card title="Situasi normal" icon={ShieldCheck}>
          <p className="text-sm text-tinta/70">
            Tidak ada bidang yang melonjak di kecamatan mana pun di wilayah Anda. Halaman ini
            diperbarui otomatis.
          </p>
        </Card>
      ) : (
        <Card
          title={`Sinyal (${nf.format(signals.length)})`}
          subtitle="Lonjakan: minimal 3 laporan dan 2× biasanya. Naik: minimal 2 laporan dan 1,5× biasanya."
          icon={Activity}
          flush
        >
          <ul className="divide-y divide-malam/[0.06]">
            {signals.map((s) => {
              const times = s.recent / Math.max(s.weeklyAverage, 0.5);
              const spike = s.level === "lonjakan";
              return (
                <li
                  key={`${s.districtCode}-${s.fieldId}`}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 px-6 py-4"
                >
                  <CategoryIcon field={s.fieldCode} color={s.fieldColor} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold",
                          spike ? "bg-ondel text-white" : "bg-emas/20 text-[#8a5a00]",
                        )}
                      >
                        <TrendingUp className="size-3" aria-hidden="true" />
                        {spike ? "Lonjakan" : "Naik"}
                      </span>
                      <span className="font-bold text-malam">{s.fieldName}</span>
                      <span className="text-tinta/70">
                        di Kec. {s.districtName}
                        {s.cityName && `, ${shortRegion(s.cityName)}`}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-tinta/70">
                      <b className="text-malam">{nf.format(s.recent)} laporan</b> dalam{" "}
                      {SPIKE_WINDOW_DAYS} hari ·{" "}
                      {s.weeklyAverage > 0 ? (
                        <>
                          biasanya {fmt(s.weeklyAverage)} per minggu ·{" "}
                          <b className={spike ? "text-ondel" : "text-[#8a5a00]"}>
                            {fmt(times)}× lipat
                          </b>
                        </>
                      ) : (
                        <b className={spike ? "text-ondel" : "text-[#8a5a00]"}>
                          {SPIKE_BASELINE_WEEKS} minggu sebelumnya tidak ada laporan
                        </b>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      // Open the report list on exactly these reports (no query strings).
                      filters.setRegion(s.districtCode);
                      filters.setPeriod(SPIKE_WINDOW_DAYS);
                      patchStoredFilters("admin.reports", { category: s.fieldId, status: "" });
                      router.push("/admin/reports");
                    }}
                    className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-ondel hover:underline"
                  >
                    Lihat laporan <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
