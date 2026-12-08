"use client";

import { isCoordinator, type ReportsListInput } from "@fkdm/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { ArrowDownUp, FilePlus2, Inbox, Paperclip, Search, UserRound, X, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/components/member-shell";
import { STATUS_FILTERS, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { MemberReportsSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

const VIEWS = [
  {
    value: "",
    label: "Laporan saya",
    short: "Saya",
    title: "Laporan saya",
    empty: "Belum ada laporan",
    hint: "Laporan yang Anda kirim akan muncul di sini beserta tindak lanjutnya.",
  },
  {
    value: "tagged",
    label: "Ditandai untuk saya",
    short: "Ditandai",
    title: "Ditandai untuk saya",
    empty: "Belum ada laporan yang ditandai",
    hint: "Koordinator atau petugas dapat menandai Anda untuk membantu menindaklanjuti laporan di wilayah Anda.",
  },
  {
    value: "region",
    label: "Laporan wilayah",
    short: "Wilayah",
    title: "Laporan wilayah",
    empty: "Belum ada laporan di wilayah Anda",
    hint: "Laporan pelapor di wilayah koordinasi Anda akan muncul di sini.",
  },
] as const;

// Order of the list; the stored value "" is the default (newest first).
const SORTS = [
  { value: "", label: "Terbaru", sort: "createdAt", desc: true },
  { value: "old", label: "Terlama", sort: "createdAt", desc: false },
  { value: "urgent", label: "Mendesak dulu", sort: "urgency", desc: true },
  { value: "title", label: "Judul A–Z", sort: "title", desc: false },
] as const;

export function MyReports() {
  const me = useMe();
  const { get, set } = useStoredFilters("member.reports");
  const status = get("status");
  const coordinator = isCoordinator(me);
  // Own reports, reports the volunteer is tagged on, or (coordinators) all reports of their region.
  const view = (VIEWS.find(
    (v) => v.value === get("view") && (v.value !== "region" || coordinator),
  ) ?? VIEWS[0]) as (typeof VIEWS)[number];

  const urgentOnly = get("urgent") === "1";
  const sortBy = SORTS.find((x) => x.value === get("sort")) ?? SORTS[0];
  // Search is typed freely and applied after a short pause.
  const [q, setQ] = useState(get("q"));
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text restarts the timer
  useEffect(() => {
    const t = setTimeout(() => q !== get("q") && set({ q }), 350);
    return () => clearTimeout(t);
  }, [q]);

  const go = (patch: { status?: string; view?: string; urgent?: string; sort?: string }) => {
    set({
      ...(patch.view !== undefined ? { view: patch.view } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.urgent !== undefined ? { urgent: patch.urgent } : {}),
      ...(patch.sort !== undefined ? { sort: patch.sort } : {}),
    });
  };

  const input: ReportsListInput = {
    status: (status || undefined) as ReportsListInput["status"],
    q: get("q") || undefined,
    urgency: urgentOnly ? "high" : undefined,
    sort: sortBy.sort,
    desc: sortBy.desc,
    pageSize: 15,
  };
  const source =
    view.value === "tagged"
      ? orpc.reports.assigned
      : view.value === "region"
        ? orpc.reports.region
        : orpc.reports.mine;
  // Infinite scroll: the next 15 load as the end of the list comes into view.
  const list = useInfiniteQuery(
    source.infiniteOptions({
      input: (page: number) => ({ ...input, page }),
      initialPageParam: 1,
      getNextPageParam: (last) =>
        last.page * last.pageSize < last.total ? last.page + 1 : undefined,
      placeholderData: keepPreviousData,
    }),
  );
  const first = list.data?.pages[0];
  const data = first && { ...first, items: list.data?.pages.flatMap((p) => p.items) ?? [] };
  const counts = data?.statusCounts;
  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const el = end.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && !isFetchingNextPage && fetchNextPage(),
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const total = counts ? counts.submitted + counts.accepted + counts.rejected : null;
  const filtered = !!(status || urgentOnly || get("q"));

  return (
    <>
      {/* Title with a one-line summary; the views switch on the right. */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-malam">{view.title}</h1>
          <p className="mt-0.5 text-sm text-tinta/60">
            {counts && total !== null ? (
              <>
                {nf.format(total)} laporan · {nf.format(counts.submitted)} menunggu ·{" "}
                {nf.format(counts.accepted)} diterima
                {counts.urgent > 0 && (
                  <span className="font-semibold text-ondel">
                    {" "}
                    · {nf.format(counts.urgent)} mendesak
                  </span>
                )}
              </>
            ) : (
              <>Halo, {me.name.split(" ")[0]}</>
            )}
          </p>
        </div>
        {VIEWS.length > 1 && (
          <div
            className="inline-flex gap-0.5 rounded-xl bg-white p-1 ring-1 ring-malam/10"
            role="tablist"
            aria-label="Jenis laporan"
          >
            {VIEWS.filter((v) => v.value !== "region" || coordinator).map((v) => (
              <button
                key={v.value}
                type="button"
                role="tab"
                aria-selected={view.value === v.value}
                title={v.label}
                onClick={() => go({ view: v.value, status: "" })}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-sm font-bold whitespace-nowrap transition",
                  view.value === v.value ? "bg-malam text-white" : "text-tinta/65 hover:text-malam",
                )}
              >
                {v.short}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* One toolbar: status, urgent, search, order. */}
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-2 ring-1 ring-malam/[0.07]">
        <fieldset className="flex shrink-0 gap-0.5 overflow-x-auto rounded-xl bg-krem/70 p-1 [scrollbar-width:none]">
          <legend className="sr-only">Status</legend>
          {STATUS_FILTERS.map((t) => {
            const selected = status === t.value;
            const n = !counts ? null : t.value ? counts[t.value] : total;
            return (
              <button
                key={t.label}
                type="button"
                aria-pressed={selected}
                onClick={() => go({ status: t.value })}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold whitespace-nowrap transition",
                  selected ? "bg-malam text-white shadow-sm" : "text-malam/70 hover:text-malam",
                )}
              >
                {t.label}
                {n !== null && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[11px] leading-5 tabular-nums",
                      selected ? "bg-white/15" : "bg-malam/[0.07]",
                    )}
                  >
                    {nf.format(n ?? 0)}
                  </span>
                )}
              </button>
            );
          })}
        </fieldset>
        <button
          type="button"
          aria-pressed={urgentOnly}
          onClick={() => go({ urgent: urgentOnly ? "" : "1" })}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold whitespace-nowrap transition",
            urgentOnly
              ? "bg-ondel text-white"
              : "text-ondel ring-1 ring-ondel/25 hover:bg-ondel/[0.06]",
          )}
        >
          <Zap className="size-4" aria-hidden="true" /> Mendesak
        </button>
        <label className="relative min-w-48 flex-1">
          <span className="sr-only">Cari laporan</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tinta/40"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul, uraian, atau kode laporan"
            className="w-full rounded-xl bg-krem/40 py-2 pr-3 pl-9 text-sm text-malam ring-1 ring-malam/10 outline-none placeholder:text-tinta/40 focus:bg-white focus:ring-2 focus:ring-emas"
          />
        </label>
        <label className="relative inline-flex shrink-0 items-center">
          <span className="sr-only">Urutkan</span>
          <ArrowDownUp
            className="pointer-events-none absolute left-3 size-4 text-tinta/50"
            aria-hidden="true"
          />
          <select
            value={sortBy.value}
            onChange={(e) => go({ sort: e.target.value })}
            className="appearance-none rounded-xl bg-white py-2 pr-4 pl-9 text-sm font-semibold text-malam ring-1 ring-malam/10 outline-none hover:ring-malam/25 focus:ring-2 focus:ring-emas"
          >
            {SORTS.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        {filtered && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              set({ status: "", urgent: "", q: "" });
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-sm font-semibold text-tinta/60 hover:text-ondel"
          >
            <X className="size-4" aria-hidden="true" /> Reset
          </button>
        )}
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
              {filtered ? "Tidak ada laporan yang cocok dengan filter" : view.empty}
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
          <div ref={end} className="flex justify-center py-6 text-sm text-tinta/50">
            {isFetchingNextPage ? (
              <span className="inline-flex items-center gap-2">
                <Spinner className="size-4" /> Memuat laporan berikutnya
              </span>
            ) : !hasNextPage && data.items.length > 15 ? (
              "Semua laporan sudah ditampilkan."
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
