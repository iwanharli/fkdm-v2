"use client";

import type { ReportsListInput, reportSorts } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Inbox, Paperclip, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ago, nf, shortRegion } from "@/components/admin/format";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge, UrgentBadge } from "@/components/admin/status-badge";
import { inputClass, Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const PERIODS = [
  { label: "Semua waktu", value: "" },
  { label: "7 hari", value: "7" },
  { label: "30 hari", value: "30" },
  { label: "90 hari", value: "90" },
  { label: "12 bulan", value: "365" },
];
const SORTS: { label: string; value: (typeof reportSorts)[number] }[] = [
  { label: "Terbaru", value: "newest" },
  { label: "Terlama", value: "oldest" },
  { label: "Mendesak dulu", value: "urgent" },
];
const STATUS_TABS = [
  { label: "Semua", value: "" },
  { label: "Menunggu", value: "submitted" },
  { label: "Diterima", value: "accepted" },
  { label: "Ditolak", value: "rejected" },
] as const;

const PAGE_SIZE = 20;

const selectClass = cn(
  inputClass,
  "appearance-none bg-[length:16px] bg-[right_0.9rem_center] bg-no-repeat py-2.5 pr-9 text-sm",
);
const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230b1736' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};

/** Filters live in the URL so a filtered list can be shared or bookmarked. */
function useFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const get = (k: string) => params.get(k) ?? "";
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch)) next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { get, set };
}

export function ReportsView() {
  const router = useRouter();
  const { get, set } = useFilters();
  const [q, setQ] = useState(get("q"));

  // Debounce typing into the URL.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text should restart the timer
  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== get("q")) set({ q });
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const input: ReportsListInput = {
    q: get("q") || undefined,
    status: (get("status") || undefined) as ReportsListInput["status"],
    urgency: get("urgency") === "high" ? "high" : undefined,
    categoryId: get("category") || undefined,
    regionCode: get("district") || get("city") || undefined,
    days: get("days") ? Number(get("days")) : null,
    sort: (get("sort") || "newest") as ReportsListInput["sort"],
    page: Math.max(1, Number(get("page")) || 1),
    pageSize: PAGE_SIZE,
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

  // Field-level categories (children of the IA/LK roots), grouped under their root.
  const categoryGroups = useMemo(() => {
    const all = categories.data ?? [];
    return all
      .filter((c) => c.parentId === null)
      .map((root) => ({ root, fields: all.filter((c) => c.parentId === root.id) }));
  }, [categories.data]);

  const data = list.data;
  const active =
    !!get("q") ||
    !!get("urgency") ||
    !!get("category") ||
    !!get("city") ||
    !!get("days") ||
    !!get("status");
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const counts = data?.statusCounts;
  const countFor = (v: string) =>
    !counts
      ? null
      : v === ""
        ? counts.submitted + counts.accepted + counts.rejected
        : counts[v as keyof typeof counts];

  return (
    <>
      <PageHeader eyebrow="Laporan" title="Semua laporan" />

      {/* Status tabs */}
      <div className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
        {STATUS_TABS.map((t) => {
          const selected = get("status") === t.value;
          const n = countFor(t.value);
          return (
            <button
              key={t.label}
              type="button"
              onClick={() => set({ status: t.value })}
              aria-pressed={selected}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold whitespace-nowrap transition",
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

      {/* Filters: one row above the results */}
      <div className="mb-5 flex flex-wrap gap-3 rounded-3xl bg-white p-4 ring-1 ring-malam/[0.07] *:min-w-0">
        <label className="relative block flex-[2_1_18rem]">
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
        <label className="flex-[1_1_11rem]">
          <span className="sr-only">Kategori</span>
          <select
            className={selectClass}
            style={chevron}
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
          </select>
        </label>
        <label className="flex-[1_1_11rem]">
          <span className="sr-only">Kota</span>
          <select
            className={selectClass}
            style={chevron}
            value={get("city")}
            onChange={(e) => set({ city: e.target.value, district: "" })}
          >
            <option value="">Semua wilayah</option>
            {cities.data?.map((c) => (
              <option key={c.code} value={c.code}>
                {shortRegion(c.name)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex-[1_1_11rem]">
          <span className="sr-only">Kecamatan</span>
          <select
            className={selectClass}
            style={chevron}
            value={get("district")}
            disabled={!get("city")}
            onChange={(e) => set({ district: e.target.value })}
          >
            <option value="">Semua kecamatan</option>
            {districts.data?.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex-[1_1_11rem]">
          <span className="sr-only">Periode</span>
          <select
            className={selectClass}
            style={chevron}
            value={get("days")}
            onChange={(e) => set({ days: e.target.value })}
          >
            {PERIODS.map((p) => (
              <option key={p.label} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-malam ring-1 ring-malam/15 select-none has-[:checked]:bg-ondel has-[:checked]:text-white has-[:checked]:ring-ondel">
            <input
              type="checkbox"
              className="sr-only"
              checked={get("urgency") === "high"}
              onChange={(e) => set({ urgency: e.target.checked ? "high" : "" })}
            />
            Mendesak
          </label>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-tinta/60">
          {data ? (
            data.total ? (
              <>
                Menampilkan{" "}
                <b className="text-malam">
                  {nf.format((data.page - 1) * data.pageSize + 1)}–
                  {nf.format(Math.min(data.total, data.page * data.pageSize))}
                </b>{" "}
                dari <b className="text-malam">{nf.format(data.total)}</b> laporan
              </>
            ) : (
              "Tidak ada laporan"
            )
          ) : (
            "Memuat…"
          )}
          {active && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                set({
                  q: "",
                  status: "",
                  urgency: "",
                  category: "",
                  city: "",
                  district: "",
                  days: "",
                });
              }}
              className="ml-3 inline-flex items-center gap-1 font-semibold text-ondel hover:underline"
            >
              <X className="size-3.5" aria-hidden="true" /> Hapus filter
            </button>
          )}
        </p>
        <label className="flex items-center gap-2 text-tinta/60">
          Urutkan
          <select
            className={cn(selectClass, "w-auto py-2")}
            style={chevron}
            value={get("sort") || "newest"}
            onChange={(e) => set({ sort: e.target.value === "newest" ? "" : e.target.value })}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!data ? (
        <div className="flex h-64 items-center justify-center rounded-3xl bg-white text-malam/60 ring-1 ring-malam/[0.07]">
          {list.isError ? "Data gagal dimuat. Muat ulang halaman." : <Spinner className="size-7" />}
        </div>
      ) : !data.items.length ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-3xl bg-white text-center text-tinta/50 ring-1 ring-malam/[0.07]">
          <Inbox className="size-9" aria-hidden="true" />
          <p>Tidak ada laporan yang cocok dengan filter.</p>
        </div>
      ) : (
        <div className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07] lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-krem/70 text-xs font-bold tracking-wide text-tinta/55 uppercase">
                <tr>
                  <th className="px-5 py-3">Laporan</th>
                  <th className="px-4 py-3">Wilayah</th>
                  <th className="px-4 py-3">Pelapor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Masuk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-malam/[0.06]">
                {data.items.map((r) => (
                  <tr
                    key={r.code}
                    onClick={() => router.push(`/admin/reports/${r.code}`)}
                    className="group cursor-pointer transition hover:bg-krem/50"
                  >
                    <td className="max-w-md px-5 py-3.5">
                      <Link
                        href={`/admin/reports/${r.code}`}
                        className="font-bold text-malam group-hover:text-ondel"
                      >
                        <span className="line-clamp-1">{r.title}</span>
                      </Link>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-tinta/50">
                        <span className="font-mono">{r.code}</span>
                        {r.categoryName && <span className="truncate">· {r.categoryName}</span>}
                        {r.attachments > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            · <Paperclip className="size-3" aria-label="lampiran" /> {r.attachments}
                          </span>
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-tinta/75">{shortRegion(r.regionName)}</td>
                    <td className="px-4 py-3.5 text-tinta/75">{r.reporterName}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={r.status} />
                        {r.urgency === "high" && <UrgentBadge />}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap text-tinta/55">
                      {ago(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone/tablet cards */}
          <ul className="space-y-3 lg:hidden">
            {data.items.map((r) => (
              <li key={r.code}>
                <Link
                  href={`/admin/reports/${r.code}`}
                  className="block rounded-3xl bg-white p-4 ring-1 ring-malam/[0.07] transition active:scale-[0.99]"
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

          {pages > 1 && (
            <nav className="mt-5 flex items-center justify-center gap-2" aria-label="Halaman">
              <PageButton
                disabled={data.page <= 1}
                onClick={() => set({ page: String(data.page - 1) })}
                label="Sebelumnya"
              >
                <ChevronLeft className="size-4" />
              </PageButton>
              <span className="px-3 text-sm text-tinta/60">
                Halaman <b className="text-malam">{data.page}</b> dari {pages}
              </span>
              <PageButton
                disabled={data.page >= pages}
                onClick={() => set({ page: String(data.page + 1) })}
                label="Berikutnya"
              >
                <ChevronRight className="size-4" />
              </PageButton>
            </nav>
          )}
        </div>
      )}
    </>
  );
}

function PageButton({
  disabled,
  onClick,
  label,
  children,
}: {
  disabled: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex size-10 items-center justify-center rounded-full bg-white text-malam ring-1 ring-malam/10 transition hover:bg-malam hover:text-white disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-malam"
    >
      {children}
    </button>
  );
}
