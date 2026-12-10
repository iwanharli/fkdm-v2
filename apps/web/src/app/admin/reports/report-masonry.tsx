"use client";

import type { ReportListItem, ReportsListInput } from "@fkdm/shared";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { CalendarDays, Camera, Inbox, MapPin, MessageSquare, UserRound } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/account/avatar";
import { FALLBACK_COLOR, iconForField } from "@/components/report/category-icon";
import { SensitiveBadge, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { ago, nf, shortRegion } from "@/lib/format";
import { rememberReportList } from "@/lib/report-nav";
import { cn } from "@/lib/utils";

const PAGE = 24;

/** Columns for the content width: 1 on phones up to 4 on wide screens. */
function useColumns() {
  const [n, setN] = useState(3);
  useEffect(() => {
    const queries = [
      ["(min-width: 1800px)", 4],
      ["(min-width: 1280px)", 3],
      ["(min-width: 640px)", 2],
    ] as const;
    const pick = () => setN(queries.find(([q]) => matchMedia(q).matches)?.[1] ?? 1);
    pick();
    const lists = queries.map(([q]) => matchMedia(q));
    for (const l of lists) l.addEventListener("change", pick);
    return () => {
      for (const l of lists) l.removeEventListener("change", pick);
    };
  }, []);
  return n;
}

/** Rough card height, to place each card under the shortest column. */
const estimate = (r: ReportListItem) =>
  (r.coverId ? 210 : 96) +
  Math.ceil(r.title.length / 32) * 24 +
  Math.min(4, Math.ceil(r.excerpt.length / 45)) * 20 +
  120;

/**
 * Reports as a masonry of cards with infinite scroll. Cards are placed once, under the shortest
 * column, so loading more never moves the ones already shown.
 */
export function ReportMasonry({ input }: { input: Omit<ReportsListInput, "page" | "pageSize"> }) {
  const list = useInfiniteQuery(
    orpc.admin.reports.list.infiniteOptions({
      input: (page: number) => ({ ...input, page, pageSize: PAGE }),
      initialPageParam: 1,
      getNextPageParam: (last) =>
        last.page * last.pageSize < last.total ? last.page + 1 : undefined,
      placeholderData: keepPreviousData,
    }),
  );
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);
  const total = list.data?.pages[0]?.total ?? 0;
  // Every card loaded so far, for previous/next on a report's own page.
  useEffect(() => {
    if (!list.data || list.isPlaceholderData) return;
    rememberReportList({
      input,
      pageSize: PAGE,
      offset: 0,
      codes: items.map((r) => r.code),
      total,
    });
  }, [list.data, list.isPlaceholderData, items, total, input]);
  const n = useColumns();
  const columns = useMemo(() => {
    const cols: { items: { r: ReportListItem; i: number }[]; h: number }[] = Array.from(
      { length: n },
      () => ({ items: [], h: 0 }),
    );
    items.forEach((r, i) => {
      const shortest = cols.reduce((a, c) => (c.h < a.h ? c : a), cols[0] as (typeof cols)[number]);
      shortest.items.push({ r, i });
      shortest.h += estimate(r);
    });
    return cols;
  }, [items, n]);

  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const el = end.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && !isFetchingNextPage && fetchNextPage(),
      { rootMargin: "800px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (list.isError && !list.data)
    return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  if (!list.data) return <MasonrySkeleton n={n} />;
  if (!items.length)
    return (
      <div className="flex flex-col items-center gap-2 rounded-3xl bg-white py-16 text-center ring-1 ring-malam/[0.07]">
        <Inbox className="size-9 text-tinta/50" aria-hidden="true" />
        <p className="font-bold text-malam">Tidak ada laporan yang cocok</p>
        <p className="text-sm text-tinta/65">
          Ubah filter atau periode untuk melihat laporan lain.
        </p>
      </div>
    );

  return (
    <div className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
      <div className="flex items-start gap-5">
        {columns.map((col, c) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: columns are positions, not data
          <ul key={c} className="flex min-w-0 flex-1 flex-col gap-5">
            {col.items.map(({ r, i }) => (
              <motion.li
                key={r.code}
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.4, delay: (i % PAGE) * 0.025, ease: [0.22, 1, 0.36, 1] }}
              >
                <MasonryCard r={r} />
              </motion.li>
            ))}
          </ul>
        ))}
      </div>
      <div ref={end} className="flex h-20 items-center justify-center text-sm text-tinta/60">
        {isFetchingNextPage ? (
          <span className="inline-flex items-center gap-2">
            <Spinner className="size-4" /> Memuat laporan berikutnya…
          </span>
        ) : hasNextPage ? null : (
          <span>Semua {nf.format(total)} laporan sudah tampil</span>
        )}
      </div>
    </div>
  );
}

function MasonryCard({ r }: { r: ReportListItem }) {
  const color = r.categoryColor ?? FALLBACK_COLOR;
  const Icon = iconForField(r.categoryField);
  const [failed, setFailed] = useState(false);
  const photo = r.coverId && !failed ? `${API_URL}/files/${r.coverId}` : null;
  const place = r.districtName ? `Kec. ${r.districtName}` : shortRegion(r.regionName);

  return (
    <Link
      href={`/admin/reports/${r.code}`}
      className={cn(
        "group block overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07] transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_50px_-30px_rgba(11,23,54,0.6)] hover:ring-malam/20",
        r.urgency === "high" && "ring-2 ring-ondel/40",
      )}
    >
      {photo ? (
        <div className="relative aspect-[4/3] overflow-hidden bg-krem">
          {/* biome-ignore lint/performance/noImgElement: private, cookie-authenticated file from the API */}
          <img
            src={photo}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="size-full object-cover transition duration-700 group-hover:scale-[1.06]"
          />
          <div className="absolute inset-x-0 top-0 flex flex-wrap items-start gap-1.5 bg-gradient-to-b from-malam/50 to-transparent p-3">
            <span className="rounded-full bg-white p-0.5 shadow-sm">
              <StatusBadge status={r.status} />
            </span>
            {r.urgency === "high" && <UrgentBadge />}
            {r.sensitive && <SensitiveBadge />}
          </div>
          {r.attachments > 0 && (
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-malam/70 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur">
              <Camera className="size-3.5" aria-hidden="true" /> {r.attachments}
            </span>
          )}
        </div>
      ) : (
        <div
          className="relative flex items-center gap-3 px-5 pt-5 pb-3"
          style={{ background: `linear-gradient(135deg, ${color}22, ${color}08 70%)` }}
        >
          <span
            className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white shadow-sm transition-transform duration-300 group-hover:-rotate-6"
            style={{ color }}
          >
            <Icon className="size-6" aria-hidden="true" />
          </span>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge status={r.status} />
            {r.urgency === "high" && <UrgentBadge />}
            {r.sensitive && <SensitiveBadge />}
          </div>
        </div>
      )}

      <div className="space-y-2.5 p-5">
        <p className="flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
          {photo && <Icon className="size-3.5" aria-hidden="true" />}
          <span className="truncate">{r.categoryName ?? "Tanpa kategori"}</span>
        </p>
        <h3 className="text-[15px] leading-snug font-extrabold text-malam group-hover:text-[#1d4fd7]">
          {r.title}
        </h3>
        {r.excerpt && (
          <p className="line-clamp-4 text-sm leading-relaxed text-tinta/75">{r.excerpt}</p>
        )}
        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-tinta/65">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden="true" /> {place}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" aria-hidden="true" /> {ago(r.createdAt)}
          </span>
        </div>
        <div className="flex items-center gap-3 border-t border-malam/[0.06] pt-3 text-xs text-tinta/65">
          <span className="inline-flex min-w-0 items-center gap-2">
            {r.reporterId ? (
              <Avatar
                name={r.reporterName}
                image={r.reporterImage}
                userRole="member"
                ring={1.5}
                className="size-6 text-[9px]"
              />
            ) : (
              <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{r.reporterName}</span>
          </span>
          {r.comments > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="size-3.5" aria-hidden="true" /> {r.comments}
            </span>
          )}
          <span className="ml-auto font-mono text-[11px] text-tinta/50">{r.code}</span>
        </div>
      </div>
    </Link>
  );
}

function MasonrySkeleton({ n }: { n: number }) {
  return (
    <div className="flex items-start gap-5" aria-busy="true">
      {Array.from({ length: n }, (_, c) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder columns
        <div key={c} className="flex flex-1 flex-col gap-5">
          {(c % 2 ? ["h-64", "h-96", "h-72"] : ["h-96", "h-60", "h-72"]).map((h) => (
            <Skeleton key={h} className={cn("w-full rounded-3xl", h)} />
          ))}
        </div>
      ))}
    </div>
  );
}
