"use client";

import { type ReportsListInput, reportSortFields } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Inbox, Search, X, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { PeriodMenu } from "@/components/admin/header-controls";
import { PageHeader } from "@/components/admin/page-header";
import { STATUS_FILTERS, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { inputClass, Spinner } from "@/components/ui/form";
import { PagerBar } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Toast, useToast } from "@/components/ui/toast";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import type { PeriodDays } from "@/lib/periods";
import { useUrlFilters } from "@/lib/use-url-filters";
import { cn } from "@/lib/utils";
import { activeChips, FILTER_KEYS } from "./filter-chips";
import { MoreFilters } from "./more-filters";
import { ReportTable } from "./report-table";

const DEFAULT_PAGE_SIZE = 10;

export function ReportsView() {
  const me = useStaff();
  const toast = useToast();
  const { get, set } = useUrlFilters();
  const [q, setQ] = useState(get("q"));

  // Debounce typing into the URL.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text should restart the timer
  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== get("q")) set({ q });
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const rangeSet = !!get("from") || !!get("to");
  // Column sort from the URL; unknown values (e.g. old links) fall back to newest first.
  const sort = (reportSortFields as readonly string[]).includes(get("sort"))
    ? (get("sort") as (typeof reportSortFields)[number])
    : "createdAt";
  const desc = get("dir") !== "asc";
  const input: ReportsListInput = {
    q: get("q") || undefined,
    status: (get("status") || undefined) as ReportsListInput["status"],
    urgency: get("urgency") === "high" ? "high" : undefined,
    categoryId: get("category") || undefined,
    regionCode: get("village") || get("district") || get("city") || undefined,
    // A custom date range replaces the preset period.
    days: get("days") && !rangeSet ? Number(get("days")) : null,
    from: get("from") || undefined,
    to: get("to") || undefined,
    dateField: get("date") === "occurred" ? "occurred" : "created",
    waitingDays: Number(get("wait")) || undefined,
    reviewer: get("reviewer") || undefined,
    attachments: (["with", "without"].includes(get("att")) ? get("att") : undefined) as
      | "with"
      | "without"
      | undefined,
    sort,
    desc,
    page: Math.max(1, Number(get("page")) || 1),
    pageSize: Number(get("size")) || DEFAULT_PAGE_SIZE,
  };

  const list = useQuery({
    ...orpc.admin.reports.list.queryOptions({ input }),
    placeholderData: keepPreviousData,
  });
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });
  const cities = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: "31" } }),
    staleTime: Infinity,
  });
  const districts = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: get("city") || "31" } }),
    enabled: !!get("city"),
    staleTime: Infinity,
  });
  const villages = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: get("district") || "31" } }),
    enabled: !!get("district"),
    staleTime: Infinity,
  });
  const reviewers = useQuery({
    ...orpc.admin.reports.reviewers.queryOptions(),
    staleTime: 5 * 60_000,
  });

  // Field-level categories (children of the IA/LK roots), grouped under their root.
  const categoryGroups = useMemo(() => {
    const all = categories.data ?? [];
    return all
      .filter((c) => c.parentId === null)
      .map((root) => ({ root, fields: all.filter((c) => c.parentId === root.id) }));
  }, [categories.data]);

  const data = list.data;
  const chips = activeChips({
    get,
    categoryName: (id) => categories.data?.find((c) => c.id === id)?.name,
    regionName: (code, regions) => regions?.find((r) => r.code === code)?.name,
    cities: cities.data,
    districts: districts.data,
    villages: villages.data,
    reviewerName: (id) => reviewers.data?.find((r) => r.id === id)?.name,
  });
  const clearAll = () => {
    setQ("");
    set(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])));
  };
  const setPeriod = (days: PeriodDays) => {
    set({ days: days ? String(days) : "", from: "", to: "" });
  };
  const counts = data?.statusCounts;
  const countFor = (v: string) =>
    !counts
      ? null
      : v === ""
        ? counts.submitted + counts.accepted + counts.rejected
        : counts[v as "submitted" | "accepted" | "rejected"];
  const urgentOn = get("urgency") === "high";

  return (
    <>
      <PageHeader
        eyebrow="Laporan"
        title="Semua laporan"
        subtitle="Kelola dan pantau seluruh laporan masyarakat"
        actions={
          <>
            <Select
              aria-label="Kota"
              value={get("city")}
              onChange={(e) => set({ city: e.target.value, district: "", village: "" })}
              className="w-52 rounded-xl py-2.5 shadow-sm"
            >
              <option value="">Semua wilayah</option>
              {cities.data?.map((c) => (
                <option key={c.code} value={c.code}>
                  {shortRegion(c.name)}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Kecamatan"
              value={get("district")}
              disabled={!get("city")}
              onChange={(e) => set({ district: e.target.value, village: "" })}
              className="w-60 rounded-xl py-2.5 shadow-sm"
            >
              <option value="">Semua kecamatan</option>
              {districts.data?.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Kelurahan"
              value={get("village")}
              disabled={!get("district")}
              onChange={(e) => set({ village: e.target.value })}
              className="w-60 rounded-xl py-2.5 shadow-sm"
            >
              <option value="">Semua kelurahan</option>
              {villages.data?.map((v) => (
                <option key={v.code} value={v.code}>
                  {v.name}
                </option>
              ))}
            </Select>
            <PeriodMenu
              value={get("days") && !rangeSet ? (Number(get("days")) as PeriodDays) : null}
              onChange={setPeriod}
              range={{ from: get("from"), to: get("to") }}
              onRangeChange={(from, to) => set({ from, to, days: "" })}
            />
          </>
        }
      />

      {/* One filter bar: status (segmented), urgency toggle, search and category. */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
        <fieldset className="flex shrink-0 gap-1 rounded-xl bg-krem/70 p-1">
          <legend className="sr-only">Status</legend>
          {STATUS_FILTERS.map((t) => {
            const selected = get("status") === t.value;
            const n = countFor(t.value);
            return (
              <button
                key={t.label}
                type="button"
                onClick={() => set({ status: t.value })}
                aria-pressed={selected}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-bold whitespace-nowrap transition",
                  selected ? "bg-malam text-white shadow-sm" : "text-malam/75 hover:text-malam",
                )}
              >
                {t.label}
                {n !== null && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                      selected ? "bg-white/15" : "bg-malam/[0.07]",
                    )}
                  >
                    {nf.format(n)}
                  </span>
                )}
              </button>
            );
          })}
        </fieldset>
        <button
          type="button"
          onClick={() => set({ urgency: urgentOn ? "" : "high" })}
          aria-pressed={urgentOn}
          className={cn(
            "inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold whitespace-nowrap transition",
            urgentOn
              ? "bg-ondel text-white"
              : "bg-ondel/[0.06] text-ondel ring-1 ring-ondel/30 hover:bg-ondel/10",
          )}
        >
          <Zap className="size-4" aria-hidden="true" />
          Mendesak
          {counts && (
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                urgentOn ? "bg-white/20" : "bg-ondel/10",
              )}
            >
              {nf.format(counts.urgent)}
            </span>
          )}
        </button>
        <label className="relative block min-w-40 flex-1">
          <span className="sr-only">Cari laporan</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/40"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul, isi, atau kode laporan"
            className={cn(inputClass, "py-2.5 pl-10 text-sm")}
          />
        </label>
        <div className="w-52">
          <Select
            aria-label="Kategori"
            value={get("category")}
            onChange={(e) => set({ category: e.target.value })}
          >
            <option value="">Semua kategori</option>
            {categoryGroups.map(({ root, fields }) => (
              <optgroup key={root.id} label={root.name}>
                <option value={root.id}>Semua {root.name}</option>
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <MoreFilters get={get} set={set} reviewers={reviewers.data} />
      </div>

      {chips.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-tinta/55">Filter aktif:</span>
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                if (c.key === "q") setQ("");
                set(c.clear);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-malam/[0.06] py-1 pr-2 pl-3 font-semibold text-malam transition hover:bg-ondel/10 hover:text-ondel"
              aria-label={`Hapus filter ${c.label}`}
            >
              {c.label}
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAll}
            className="ml-1 font-semibold text-ondel hover:underline"
          >
            Hapus semua
          </button>
        </div>
      )}

      {!data ? (
        <div className="flex h-64 items-center justify-center rounded-2xl bg-white text-malam/60 ring-1 ring-malam/[0.07]">
          {list.isError ? "Data gagal dimuat. Muat ulang halaman." : <Spinner className="size-7" />}
        </div>
      ) : !data.items.length ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white text-center text-tinta/50 ring-1 ring-malam/[0.07]">
          <Inbox className="size-9" aria-hidden="true" />
          <p>Tidak ada laporan yang cocok dengan filter.</p>
        </div>
      ) : (
        <>
          <div className="hidden lg:block">
            <ReportTable
              items={data.items}
              canReview={me.role === "admin" || me.role === "superadmin"}
              onCopied={toast.show}
              sort={sort}
              desc={desc}
              onSort={(field, nextDesc) =>
                set({ sort: field === "createdAt" ? "" : field, dir: nextDesc ? "" : "asc" })
              }
            />
          </div>

          {/* Phone/tablet cards */}
          <ul className="space-y-3 lg:hidden">
            {data.items.map((r) => (
              <li key={r.code}>
                <Link
                  href={`/admin/reports/${r.code}`}
                  className="block rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07] transition active:scale-[0.99]"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={r.status} />
                    {r.urgency === "high" && <UrgentBadge />}
                    <span className="ml-auto text-xs text-tinta/45">{ago(r.createdAt)}</span>
                  </div>
                  <p className="mt-2 font-bold text-malam">{r.title}</p>
                  <p className="mt-1 text-xs text-tinta/55">
                    <span className="font-mono">{r.code}</span> · {shortRegion(r.regionName)} ·{" "}
                    {r.reporterName}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          <PagerBar
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={(p) => set({ page: String(p) })}
            onPageSizeChange={(s) => set({ size: s === DEFAULT_PAGE_SIZE ? "" : String(s) })}
            noun="laporan"
            loading={list.isPlaceholderData}
          />
        </>
      )}
      <Toast message={toast.message} />
    </>
  );
}
