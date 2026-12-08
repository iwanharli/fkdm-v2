"use client";

import { isCoordinator, type ReportsListInput } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FilePlus2, Inbox, Paperclip, UserRound } from "lucide-react";
import Link from "next/link";
import { useMe } from "@/components/member-shell";
import { STATUS_FILTERS, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { MemberReportsSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

const VIEWS = [
  {
    value: "",
    label: "Laporan saya",
    title: "Laporan saya",
    empty: "Belum ada laporan",
    hint: "Laporan yang Anda kirim akan muncul di sini beserta tindak lanjutnya.",
  },
  {
    value: "tagged",
    label: "Ditandai untuk saya",
    title: "Ditandai untuk saya",
    empty: "Belum ada laporan yang ditandai",
    hint: "Koordinator atau petugas dapat menandai Anda untuk membantu menindaklanjuti laporan di wilayah Anda.",
  },
  {
    value: "region",
    label: "Laporan wilayah",
    title: "Laporan wilayah",
    empty: "Belum ada laporan di wilayah Anda",
    hint: "Laporan pelapor di wilayah koordinasi Anda akan muncul di sini.",
  },
] as const;

export function MyReports() {
  const me = useMe();
  const { get, set } = useStoredFilters("member.reports");
  const status = get("status");
  const page = Math.max(1, Number(get("page")) || 1);
  const coordinator = isCoordinator(me);
  // Own reports, reports the volunteer is tagged on, or (coordinators) all reports of their region.
  const view = (VIEWS.find(
    (v) => v.value === get("view") && (v.value !== "region" || coordinator),
  ) ?? VIEWS[0]) as (typeof VIEWS)[number];

  const go = (patch: { status?: string; page?: number; view?: string }) => {
    set({
      ...(patch.view !== undefined ? { view: patch.view } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.page ? { page: patch.page > 1 ? String(patch.page) : "" } : {}),
    });
    // Turning a page shows its first card; changing a tab keeps the view where it is.
    if (patch.page && patch.status === undefined && patch.view === undefined)
      window.scrollTo({ top: 0 });
  };

  const input: ReportsListInput = {
    status: (status || undefined) as ReportsListInput["status"],
    page,
    pageSize: 15,
  };
  const source =
    view.value === "tagged"
      ? orpc.reports.assigned
      : view.value === "region"
        ? orpc.reports.region
        : orpc.reports.mine;
  const list = useQuery({
    ...source.queryOptions({ input }),
    placeholderData: keepPreviousData,
  });
  const data = list.data;
  const counts = data?.statusCounts;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">
            Halo, {me.name.split(" ")[0]}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
            {view.title}
          </h1>
        </div>
        <Link
          href="/reports/new"
          className="hidden items-center gap-2 rounded-full bg-malam px-5 py-3 text-sm font-bold text-white transition hover:bg-malam-2 sm:inline-flex"
        >
          <FilePlus2 className="size-4" aria-hidden="true" /> Buat laporan
        </Link>
      </div>

      <div
        className="mb-4 inline-flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-malam/10"
        role="tablist"
        aria-label="Jenis laporan"
      >
        {VIEWS.filter((v) => v.value !== "region" || coordinator).map((v) => (
          <button
            key={v.value}
            type="button"
            role="tab"
            aria-selected={view.value === v.value}
            onClick={() => go({ view: v.value, status: "", page: 1 })}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-bold whitespace-nowrap transition",
              view.value === v.value ? "bg-malam text-white" : "text-tinta/65 hover:text-malam",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="-mx-1 mb-5 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
        {STATUS_FILTERS.map((t) => {
          const selected = status === t.value;
          const n = !counts
            ? null
            : t.value
              ? counts[t.value]
              : counts.submitted + counts.accepted + counts.rejected;
          return (
            <button
              key={t.label}
              type="button"
              aria-pressed={selected}
              onClick={() => go({ status: t.value, page: 1 })}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition",
                selected
                  ? "bg-malam text-white"
                  : "bg-white text-tinta/70 ring-1 ring-malam/10 hover:text-malam",
              )}
            >
              {t.label}
              {n !== null && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs tabular-nums",
                    selected ? "bg-white/15" : "bg-malam/5",
                  )}
                >
                  {nf.format(n)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!data ? (
        list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <MemberReportsSkeleton />
        )
      ) : !data.items.length ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-malam/[0.07]">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-malam text-emas">
            {view.value ? (
              <Inbox className="size-7" aria-hidden="true" />
            ) : (
              <FilePlus2 className="size-7" aria-hidden="true" />
            )}
          </span>
          <div>
            <p className="text-lg font-extrabold text-malam">
              {status ? "Tidak ada laporan dengan status ini" : view.empty}
            </p>
            <p className="mt-1 text-sm text-tinta/60">{view.hint}</p>
          </div>
          {!view.value && (
            <Link
              href="/reports/new"
              className="rounded-full bg-emas px-6 py-3 font-bold text-malam transition hover:bg-emas-2"
            >
              Buat laporan
            </Link>
          )}
        </div>
      ) : (
        <div className={cn("appear transition-opacity", list.isPlaceholderData && "opacity-60")}>
          <ul className="grid gap-3 md:grid-cols-2">
            {data.items.map((r) => (
              <li key={r.code}>
                <Link
                  href={`/reports/${r.code}`}
                  className="group block h-full rounded-3xl bg-white p-5 ring-1 ring-malam/[0.07] transition hover:-translate-y-0.5 hover:ring-malam/25"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={r.status} />
                    {r.urgency === "high" && <UrgentBadge />}
                    <span className="ml-auto text-xs text-tinta/45">{ago(r.createdAt)}</span>
                  </div>
                  <p className="mt-3 line-clamp-2 font-extrabold text-malam group-hover:text-ondel">
                    {r.title}
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-tinta/55">
                    <span className="font-mono">{r.code}</span>
                    <span>· {shortRegion(r.regionName)}</span>
                    {r.categoryName && <span>· {r.categoryName}</span>}
                    {r.attachments > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        · <Paperclip className="size-3" aria-label="lampiran" /> {r.attachments}
                      </span>
                    )}
                  </p>
                  {view.value && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-tinta/65">
                      <UserRound className="size-3.5" aria-hidden="true" /> {r.reporterName}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav className="mt-6 flex items-center justify-center gap-2" aria-label="Halaman">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => go({ page: page - 1 })}
                aria-label="Sebelumnya"
                className="flex size-10 items-center justify-center rounded-full bg-white text-malam ring-1 ring-malam/10 disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="px-3 text-sm text-tinta/60">
                Halaman <b className="text-malam">{page}</b> dari {pages}
              </span>
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => go({ page: page + 1 })}
                aria-label="Berikutnya"
                className="flex size-10 items-center justify-center rounded-full bg-white text-malam ring-1 ring-malam/10 disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </nav>
          )}
        </div>
      )}
    </>
  );
}
