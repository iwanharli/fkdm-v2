"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Bot, MapPin, Tags } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { SummariesSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { PagerBar } from "@/components/ui/pagination";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AnalysisDetail, FactsRow, SourceBadge, weekLabel } from "../insights";

/** Every weekly summary of the staff member's own region, newest first. */
export function SummariesView() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const list = useQuery({
    ...orpc.admin.aiSummaries.queryOptions({ input: { page, pageSize } }),
    placeholderData: keepPreviousData,
  });
  const data = list.data;

  return (
    <>
      <PageHeader
        title="Ringkasan mingguan"
        subtitle={
          <Link href="/admin/analysis" className="inline-flex items-center gap-1 hover:text-ondel">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Analisis laporan
          </Link>
        }
      />
      {!data ? (
        list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <SummariesSkeleton />
        )
      ) : !data.items.length ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white px-6 text-center ring-1 ring-malam/[0.07]">
          <Bot className="size-9 text-tinta/70" aria-hidden="true" />
          <p className="font-bold text-malam">Belum ada ringkasan</p>
          <p className="max-w-md text-sm text-tinta/65">
            Ringkasan dibuat setiap Senin pukul 06.00 WIB untuk pekan sebelumnya, untuk wilayah
            tugas Anda.
          </p>
        </div>
      ) : (
        <>
          <ol
            className={cn(
              "appear space-y-4 transition-opacity",
              list.isPlaceholderData && "opacity-60",
            )}
          >
            {data.items.map((s, i) => (
              <li
                key={s.weekStart}
                className="rounded-2xl bg-white p-5 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-extrabold text-malam">
                    Pekan {weekLabel(s.weekStart, s.weekEnd)}
                  </h2>
                  <SourceBadge provider={s.provider} />
                </div>
                <p className="mt-2 max-w-5xl text-sm leading-relaxed text-tinta/85">{s.summary}</p>
                {s.analysis &&
                  (i === 0 ? (
                    <AnalysisDetail a={s.analysis} />
                  ) : (
                    <details className="group mt-3">
                      <summary className="cursor-pointer text-sm font-bold text-[#1d4fd7] marker:content-none hover:underline">
                        <span className="group-open:hidden">Baca analisis lengkap</span>
                        <span className="hidden group-open:inline">Tutup analisis</span>
                      </summary>
                      <AnalysisDetail a={s.analysis} />
                    </details>
                  ))}
                {s.facts && (
                  <div className="mt-4 space-y-2 border-t border-malam/[0.06] pt-3">
                    <FactsRow facts={s.facts} />
                    {(s.facts.topCategories.length > 0 || s.facts.topRegions.length > 0) && (
                      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-tinta/70">
                        {s.facts.topCategories.length > 0 && (
                          <span className="inline-flex items-center gap-1.5">
                            <Tags className="size-3.5" aria-hidden="true" />
                            {s.facts.topCategories.map((c) => `${c.name} (${c.count})`).join(", ")}
                          </span>
                        )}
                        {s.facts.topRegions.length > 0 && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            {s.facts.topRegions.map((r) => `${r.name} (${r.count})`).join(", ")}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
          <PagerBar
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
            sizes={[12, 26, 52]}
            noun="pekan"
            loading={list.isPlaceholderData}
          />
        </>
      )}
    </>
  );
}
