"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight, Gauge } from "lucide-react";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { TableSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { nf, shortRegion } from "@/lib/format";
import { useReviewRules } from "@/lib/rules";
import { cn } from "@/lib/utils";

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);

/** Green from 80 %, amber from 50 %, red below; grey when there is nothing to measure. */
function Rate({ value }: { value: number | null }) {
  if (value === null) return <span className="text-tinta/40">-</span>;
  return (
    <span
      className={cn(
        "inline-flex min-w-14 justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums",
        value >= 80
          ? "bg-kelapa/12 text-[#1d6b4c]"
          : value >= 50
            ? "bg-emas/20 text-[#8a5a00]"
            : "bg-ondel/10 text-ondel-2",
      )}
    >
      {value}%
    </span>
  );
}

function hours(h: number | null) {
  if (h === null) return "-";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} menit`;
  return h < 48 ? `${Math.round(h)} jam` : `${Math.round(h / 24)} hari`;
}

/** Per region below the chosen one: how reports are handled in the chosen period. */
export function PerformanceView() {
  const filters = useGlobalFilters();
  const data = useQuery({
    ...orpc.admin.performance.queryOptions({ input: filters.query }),
    placeholderData: keepPreviousData,
  });
  const d = data.data;
  const rules = useReviewRules();
  const deeper = d && d.level !== "kelurahan";

  return (
    <>
      <PageHeader
        title="Kinerja wilayah"
        subtitle={
          rules
            ? `Tepat waktu: diputuskan dalam ${rules.sla.high} jam (mendesak) atau ${rules.sla.normal} jam (biasa)`
            : "Penanganan laporan per wilayah"
        }
        actions={<GlobalFilters />}
      />
      {data.isError ? (
        <ErrorState error={data.error} onRetry={() => data.refetch()} />
      ) : !d ? (
        <TableSkeleton label="kinerja" cols={7} />
      ) : !d.rows.length ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-white px-6 py-14 text-center text-tinta/60 ring-1 ring-malam/[0.07]">
          <Gauge className="size-9" aria-hidden="true" />
          <p>Belum ada laporan pada periode dan wilayah ini.</p>
        </div>
      ) : (
        <div
          className={cn(
            "overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07] transition-opacity",
            data.isFetching && "opacity-70",
          )}
        >
          <table className="w-full text-left text-sm">
            <thead className="border-b border-malam/[0.08] bg-[#eef1f7] text-xs font-bold tracking-wide text-tinta/60 uppercase">
              <tr>
                <th className="py-3 pr-3 pl-5">{d.level}</th>
                <th className="px-3 py-3 text-right">Laporan</th>
                <th className="px-3 py-3 text-center">Ditinjau</th>
                <th className="px-3 py-3 text-center">Tepat waktu</th>
                <th className="px-3 py-3 text-right max-md:hidden">Median tinjau</th>
                <th className="px-3 py-3 text-right">Menunggu</th>
                <th className="px-3 py-3 text-right">Lewat tenggat</th>
                <th className="py-3 pr-5 pl-3 text-right max-lg:hidden">Pelapor aktif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-malam/[0.06]">
              {d.rows.map((r) => (
                <tr key={r.code}>
                  <td className="py-3 pr-3 pl-5">
                    {deeper ? (
                      <button
                        type="button"
                        onClick={() => filters.setRegion(r.code)}
                        className="group inline-flex items-center gap-1 text-left font-semibold text-malam hover:text-ondel"
                        title="Lihat per wilayah di bawahnya"
                      >
                        {shortRegion(r.name)}
                        <ChevronRight
                          className="size-4 text-tinta/40 group-hover:text-ondel"
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <span className="font-semibold text-malam">{shortRegion(r.name)}</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-malam tabular-nums">
                    {nf.format(r.total)}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <Rate value={pct(r.decided, r.total)} />
                  </td>
                  <td className="px-3 py-3 text-center">
                    <Rate value={pct(r.onTime, r.decided)} />
                  </td>
                  <td className="px-3 py-3 text-right text-tinta/70 tabular-nums max-md:hidden">
                    {hours(r.medianHours)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{nf.format(r.waiting)}</td>
                  <td
                    className={cn(
                      "px-3 py-3 text-right font-bold tabular-nums",
                      r.late ? "text-ondel" : "text-tinta/40",
                    )}
                  >
                    {nf.format(r.late)}
                  </td>
                  <td className="py-3 pr-5 pl-3 text-right tabular-nums max-lg:hidden">
                    {nf.format(r.reporters)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
