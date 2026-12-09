"use client";

import type { MembersListInput } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUpDown,
  FileText,
  Medal,
  Search,
  Siren,
  Sparkles,
  UserCheck,
  UsersRound,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { StatTile } from "@/components/admin/stat-tile";
import { MembersSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass } from "@/components/ui/form";
import { PagerBar } from "@/components/ui/pagination";
import { orpc } from "@/lib/api";
import { ago, initials, nf, shortRegion } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

type Sort = NonNullable<MembersListInput["sort"]>;
const SORTS: Sort[] = ["rank", "name", "reports", "lastReport"];
const DEFAULT_PAGE_SIZE = 20;
const MEDAL = ["text-[#d4a017]", "text-[#9aa3ad]", "text-[#b8732e]"];

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** Volunteers ranked by accepted reports in the top bar's region and period. */
export function MembersView() {
  const router = useRouter();
  const filters = useGlobalFilters();
  const { get, set } = useStoredFilters("admin.members");
  const [q, setQ] = useState(get("q"));
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text should restart the timer
  useEffect(() => {
    const t = setTimeout(() => q !== get("q") && set({ q }), 350);
    return () => clearTimeout(t);
  }, [q]);

  const sort = (SORTS as string[]).includes(get("sort")) ? (get("sort") as Sort) : "rank";
  const input: MembersListInput = {
    ...filters.query,
    q: get("q") || undefined,
    sort,
    page: Math.max(1, Number(get("page")) || 1),
    pageSize: Number(get("size")) || DEFAULT_PAGE_SIZE,
  };
  const list = useQuery({
    ...orpc.admin.members.list.queryOptions({ input }),
    placeholderData: keepPreviousData,
  });
  const data = list.data;
  const t = data?.totals;

  const head = (field: Sort, label: string, className: string) => (
    <th
      scope="col"
      aria-sort={sort === field ? "descending" : undefined}
      className={cn("py-3.5", className)}
    >
      <button
        type="button"
        onClick={() => set({ sort: field === "rank" ? "" : field })}
        className={cn(
          "group inline-flex items-center gap-1.5 uppercase transition hover:text-malam",
          sort === field && "text-malam [&_svg]:text-ondel",
        )}
      >
        {label}
        {sort === field ? (
          <ArrowDown className="size-3.5" aria-hidden="true" />
        ) : (
          <ArrowUpDown className="size-3.5 opacity-50 group-hover:opacity-100" aria-hidden="true" />
        )}
      </button>
    </th>
  );

  return (
    <>
      <PageHeader
        title="Data pelapor"
        subtitle="Peringkat pelapor menurut laporan yang diterima pada periode ini"
        actions={<GlobalFilters />}
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {(
          [
            {
              label: "Pelapor",
              icon: UsersRound,
              tone: "blue",
              value: t?.members,
              note: "terdaftar di wilayah ini",
            },
            {
              label: "Aktif melapor",
              icon: UserCheck,
              tone: "violet",
              value: t?.active,
              note: t ? `${pct(t.active, t.members)}% dari pelapor` : "",
            },
            {
              label: "Laporan",
              icon: FileText,
              tone: "amber",
              value: t?.reports,
              note: "pada periode ini",
            },
            {
              label: "Diterima",
              icon: Sparkles,
              tone: "green",
              value: t?.accepted,
              note: t ? `${pct(t.accepted, t.reports)}% dari laporan` : "",
            },
            {
              label: "Mendesak",
              icon: Siren,
              tone: "red",
              value: t?.urgent,
              note: t ? `${pct(t.urgent, t.reports)}% dari laporan` : "",
            },
          ] as const
        ).map((k, i) => (
          <StatTile key={k.label} index={i} {...k} />
        ))}
      </div>

      <div className="mb-4 flex items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
        <label className="relative block flex-1">
          <span className="sr-only">Cari pelapor</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/70"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari berdasarkan nama atau ID Anggota"
            className={cn(inputClass, "py-2.5 pl-10 text-sm")}
          />
        </label>
      </div>

      {!data ? (
        list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <MembersSkeleton />
        )
      ) : !data.items.length ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white text-center text-tinta/70 ring-1 ring-malam/[0.07]">
          <UsersRound className="size-9" aria-hidden="true" />
          <p>Tidak ada pelapor yang cocok.</p>
        </div>
      ) : (
        <>
          <div className="appear rounded-3xl bg-white shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07]">
            <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm [&_tbody_tr:last-child_td]:border-b-0 [&_td]:border-b [&_td]:border-malam/[0.06] [&_th:first-child]:rounded-tl-3xl [&_th:last-child]:rounded-tr-3xl">
              <thead className="bg-[#eef1f7] text-xs font-bold tracking-wide text-tinta/70 uppercase [&_th]:border-b [&_th]:border-malam/[0.08] [&_th]:bg-[#eef1f7]">
                <tr>
                  {head("rank", "Peringkat", "w-32 pl-5")}
                  {head("name", "Pelapor", "")}
                  <th className="w-[18%] px-3 py-3.5">Wilayah</th>
                  {head("reports", "Laporan", "w-28 px-3")}
                  <th className="w-28 px-3 py-3.5">Diterima</th>
                  <th className="w-28 px-3 py-3.5">Ditolak</th>
                  <th className="w-44 px-3 py-3.5">Tingkat diterima</th>
                  {head("lastReport", "Laporan terakhir", "w-40 pr-5")}
                </tr>
              </thead>
              <tbody>
                {data.items.map((m, i) => {
                  const rate = pct(m.accepted, m.reports);
                  return (
                    <motion.tr
                      key={m.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: i * 0.02 }}
                      onClick={() => router.push(`/admin/members/${m.code}`)}
                      className="group cursor-pointer transition-colors hover:bg-krem/45"
                    >
                      <td className="py-3 pl-5">
                        {m.reports ? (
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-malam tabular-nums">
                            {m.rank <= 3 && (
                              <Medal
                                className={cn("size-5", MEDAL[m.rank - 1])}
                                aria-hidden="true"
                              />
                            )}
                            #{m.rank}
                          </span>
                        ) : (
                          <span className="text-tinta/70">-</span>
                        )}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-malam text-xs font-extrabold text-emas">
                            {initials(m.name)}
                          </span>
                          <div className="min-w-0">
                            <Link
                              href={`/admin/members/${m.code}`}
                              onClick={(e) => e.stopPropagation()}
                              className="block truncate font-bold text-malam group-hover:text-ondel"
                            >
                              {m.name}
                            </Link>
                            <p className="truncate text-xs text-tinta/65">
                              <span className="font-mono">{m.code}</span>
                              {m.status === "suspended" && (
                                <span className="ml-2 font-semibold text-ondel">Nonaktif</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="truncate px-3 py-3 text-tinta/80" title={m.regionName ?? ""}>
                        {m.regionName ? shortRegion(m.regionName) : "-"}
                      </td>
                      <td className="px-3 py-3 font-bold text-malam tabular-nums">
                        {nf.format(m.reports)}
                      </td>
                      <td className="px-3 py-3 text-tinta/80 tabular-nums">
                        {nf.format(m.accepted)}
                      </td>
                      <td className="px-3 py-3 text-tinta/80 tabular-nums">
                        {nf.format(m.rejected)}
                      </td>
                      <td className="px-3 py-3">
                        {m.reports ? (
                          <span className="flex items-center gap-2">
                            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-malam/[0.07]">
                              <span
                                className="block h-full rounded-full bg-kelapa"
                                style={{ width: `${rate}%` }}
                              />
                            </span>
                            <span className="w-9 text-right text-xs font-semibold text-tinta/70 tabular-nums">
                              {rate}%
                            </span>
                          </span>
                        ) : (
                          <span className="text-tinta/70">-</span>
                        )}
                      </td>
                      <td className="py-3 pr-5 text-tinta/70">
                        {m.lastReportAt ? ago(m.lastReportAt) : "-"}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={(p) => set({ page: String(p) })}
            onPageSizeChange={(s) => set({ size: s === DEFAULT_PAGE_SIZE ? "" : String(s) })}
            sizes={[20, 50, 100]}
            noun="pelapor"
            loading={list.isPlaceholderData}
          />
        </>
      )}
    </>
  );
}
