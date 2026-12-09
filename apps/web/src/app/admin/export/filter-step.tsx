"use client";

import { AUDIT_GROUP_LABEL, userRoles } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useGlobalFilters } from "@/components/admin/global-filters";
import { PeriodMenu } from "@/components/admin/header-controls";
import { RegionMenu } from "@/components/admin/region-selects";
import { STATUS_FILTERS } from "@/components/report/status-badge";
import { inputClass } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { ROLE_LABEL, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FILTER_KEYS, WAIT_OPTIONS } from "../reports/filter-chips";
import { ReporterPicker } from "../reports/more-filters";
import { DATASETS, type Dataset } from "./export-config";

export type Store = { get: (k: string) => string; set: (patch: Record<string, string>) => void };

/** Label above a control. */
function Block({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="mb-1.5 text-xs font-bold tracking-wide text-tinta/70 uppercase">{label}</p>
      {children}
    </div>
  );
}

/** Mutually exclusive choices as a segmented control. */
function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap gap-1 rounded-xl bg-krem/70 p-1">
        {options.map((o) => (
          <button
            key={o.value || "all"}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-sm font-bold whitespace-nowrap transition",
              value === o.value
                ? "bg-malam text-white shadow-sm"
                : "text-malam/70 hover:text-malam",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Search box that writes to the store a moment after the last key. */
function SearchBox({ store, placeholder }: { store: Store; placeholder: string }) {
  const [q, setQ] = useState(store.get("q"));
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text restarts the timer
  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== store.get("q")) store.set({ q });
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/70"
        aria-hidden="true"
      />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, "py-2.5 pl-10 text-sm")}
      />
    </label>
  );
}

/** Step 2: which rows go into the file. */
export function FilterStep({
  dataset,
  stores,
  auditRange,
  onAuditRange,
  periodLabel,
}: {
  dataset: Dataset;
  stores: Record<Dataset, Store>;
  auditRange: { from: string; to: string };
  onAuditRange: (range: { from: string; to: string }) => void;
  /** The period chosen (reports only), in words. */
  periodLabel: string;
}) {
  const store = stores[dataset];
  const page = DATASETS[dataset].listPage;
  return (
    <div className="space-y-6">
      <p className="rounded-2xl bg-[#eaf1ff] px-4 py-3 text-sm leading-relaxed text-malam/80 dark:bg-white/[0.06]">
        Filter di langkah ini sama dengan filter halaman{" "}
        <Link href={page.href} className="font-bold text-malam underline-offset-2 hover:underline">
          {page.label}
        </Link>
        , jadi perubahan di sini juga berlaku di sana.
      </p>
      {dataset === "reports" && <ReportFilters store={store} periodLabel={periodLabel} />}
      {dataset === "analysis" && <AnalysisFilters store={store} />}
      {dataset === "users" && <UserFilters store={store} />}
      {dataset === "audit" && (
        <AuditFilters store={store} range={auditRange} onRange={onAuditRange} />
      )}
    </div>
  );
}

function ReportFilters({ store, periodLabel }: { store: Store; periodLabel: string }) {
  const { get, set } = store;
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });
  const reviewers = useQuery({
    ...orpc.admin.reports.reviewers.queryOptions(),
    staleTime: 5 * 60_000,
  });
  const groups = useMemo(() => {
    const all = categories.data ?? [];
    return all
      .filter((c) => c.parentId === null)
      .map((root) => ({ root, fields: all.filter((c) => c.parentId === root.id) }));
  }, [categories.data]);
  const any = FILTER_KEYS.some((k) => get(k));
  const global = useGlobalFilters();
  const limited = !!(global.query.days || global.query.from || global.query.to);

  return (
    <>
      <RegionPeriod />

      <div className="grid gap-5 md:grid-cols-2">
        <Block label="Status">
          <Segmented
            label="Status"
            value={get("status")}
            options={STATUS_FILTERS}
            onChange={(status) => set({ status })}
          />
        </Block>
        <Block label="Urgensi">
          <Segmented
            label="Urgensi"
            value={get("urgency")}
            options={[
              { value: "", label: "Semua" },
              { value: "high", label: "Hanya mendesak" },
            ]}
            onChange={(urgency) => set({ urgency })}
          />
        </Block>
        <Block label="Kategori">
          <Select
            aria-label="Kategori"
            value={get("category")}
            onChange={(e) => set({ category: e.target.value })}
          >
            <option value="">Semua kategori</option>
            {groups.map(({ root, fields }) => (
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
        </Block>
        <Block label="Kata kunci">
          <SearchBox store={store} placeholder="Judul, kode, uraian, atau pelapor" />
        </Block>
        <Block label="Periode menurut">
          <Segmented
            label="Periode menurut"
            value={get("date")}
            options={[
              { value: "", label: "Tanggal laporan" },
              { value: "occurred", label: "Tanggal kejadian" },
            ]}
            onChange={(date) => set({ date })}
          />
        </Block>
        <Block label="Lampiran">
          <Segmented
            label="Lampiran"
            value={get("att")}
            options={[
              { value: "", label: "Semua" },
              { value: "with", label: "Ada lampiran" },
              { value: "without", label: "Tanpa" },
            ]}
            onChange={(att) => set({ att })}
          />
        </Block>
        <Block label="Ditinjau oleh">
          <Select
            aria-label="Ditinjau oleh"
            value={get("reviewer")}
            onChange={(e) => set({ reviewer: e.target.value })}
          >
            <option value="">Siapa saja</option>
            <option value="me">Saya</option>
            {reviewers.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </Block>
        <Block label="Menunggu tinjauan">
          <Select
            aria-label="Menunggu tinjauan"
            value={get("wait")}
            onChange={(e) => set({ wait: e.target.value })}
          >
            <option value="">Tanpa batas</option>
            {WAIT_OPTIONS.map((d) => (
              <option key={d} value={String(d)}>
                Lebih dari {d} hari
              </option>
            ))}
          </Select>
        </Block>
        <div className="md:col-span-2">
          <label
            htmlFor="export-reporter"
            className="mb-1.5 block text-xs font-bold tracking-wide text-tinta/70 uppercase"
          >
            Pelapor
          </label>
          <ReporterPicker
            id="export-reporter"
            value={get("reporter")}
            name={get("reporterName") || undefined}
            onChange={(reporter, reporterName) => set({ reporter, reporterName })}
          />
          {/* A reporter's export usually means all their reports, not only this period's. */}
          {get("reporter") && limited && (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-tinta/75">
              Hanya laporan {periodLabel.toLowerCase()} yang ikut.
              <button
                type="button"
                onClick={() => global.setPeriod(null)}
                className="font-bold text-malam underline-offset-2 hover:underline"
              >
                Pakai semua waktu
              </button>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {any && (
          <ResetButton onClick={() => set(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])))} />
        )}
      </div>
    </>
  );
}

function UserFilters({ store }: { store: Store }) {
  const { get, set } = store;
  const cities = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: "31" } }),
    staleTime: 60 * 60_000,
  });
  const any = !!(get("q") || get("role") || get("status") || get("city"));
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <Block label="Peran" className="md:col-span-2">
          <Segmented
            label="Peran"
            value={get("role")}
            options={[
              { value: "", label: "Semua" },
              ...userRoles.map((r) => ({ value: r, label: ROLE_LABEL[r] ?? r })),
            ]}
            onChange={(role) => set({ role })}
          />
        </Block>
        <Block label="Status akun">
          <Segmented
            label="Status akun"
            value={get("status")}
            options={[
              { value: "", label: "Semua" },
              { value: "active", label: "Aktif" },
              { value: "suspended", label: "Nonaktif" },
            ]}
            onChange={(status) => set({ status })}
          />
        </Block>
        <Block label="Wilayah">
          <Select
            aria-label="Wilayah"
            value={get("city")}
            onChange={(e) => set({ city: e.target.value })}
          >
            <option value="">Semua wilayah</option>
            {cities.data?.map((c) => (
              <option key={c.code} value={c.code}>
                {shortRegion(c.name)}
              </option>
            ))}
          </Select>
        </Block>
        <Block label="Kata kunci" className="md:col-span-2">
          <SearchBox store={store} placeholder="Nama, email, ID Anggota, atau nomor HP" />
        </Block>
      </div>
      {any && <ResetButton onClick={() => set({ q: "", role: "", status: "", city: "" })} />}
    </>
  );
}

function AuditFilters({
  store,
  range,
  onRange,
}: {
  store: Store;
  range: { from: string; to: string };
  onRange: (range: { from: string; to: string }) => void;
}) {
  const { get, set } = store;
  const any = !!(get("q") || get("group") || range.from || range.to);
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <Block label="Jenis aksi">
          <Select
            aria-label="Jenis aksi"
            value={get("group")}
            onChange={(e) => set({ group: e.target.value })}
          >
            <option value="">Semua aksi</option>
            {Object.entries(AUDIT_GROUP_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </Block>
        <Block label="Kata kunci">
          <SearchBox store={store} placeholder="Nama, ID Anggota, atau kode objek" />
        </Block>
        <Block label="Dari tanggal">
          <input
            type="date"
            value={range.from}
            max={range.to || undefined}
            onChange={(e) => onRange({ ...range, from: e.target.value })}
            className={cn(inputClass, "py-2.5 text-sm")}
          />
        </Block>
        <Block label="Sampai tanggal">
          <input
            type="date"
            value={range.to}
            min={range.from || undefined}
            onChange={(e) => onRange({ ...range, to: e.target.value })}
            className={cn(inputClass, "py-2.5 text-sm")}
          />
        </Block>
      </div>
      {any && (
        <ResetButton
          onClick={() => {
            set({ q: "", group: "" });
            onRange({ from: "", to: "" });
          }}
        />
      )}
    </>
  );
}

function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-sm font-bold text-ondel hover:underline"
    >
      <RotateCcw className="size-4" aria-hidden="true" /> Hapus semua filter
    </button>
  );
}

/** The panel-wide region and period, set here instead of the top bar on this page so the
 * whole export is configured in one form (they still apply to the other pages). */
function RegionPeriod() {
  const global = useGlobalFilters();
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Block label="Wilayah">
        <RegionMenu full value={global.region} onChange={global.setRegion} />
      </Block>
      <Block label="Periode">
        <PeriodMenu
          full
          value={global.days}
          onChange={global.setPeriod}
          range={{ from: global.from, to: global.to }}
          onRangeChange={global.setRange}
        />
      </Block>
    </div>
  );
}

/** The analysis briefing: region and period, then the issue to focus on. */
function AnalysisFilters({ store }: { store: Store }) {
  const { get, set } = store;
  const categories = useQuery({ ...orpc.categories.list.queryOptions(), staleTime: 5 * 60_000 });
  const groups = useMemo(() => {
    const all = categories.data ?? [];
    return all
      .filter((c) => c.parentId === null)
      .map((root) => ({ root, fields: all.filter((c) => c.parentId === root.id) }));
  }, [categories.data]);
  const any = !!(get("category") || get("status") || get("urgency"));
  return (
    <>
      <RegionPeriod />
      <div className="grid gap-5 md:grid-cols-2">
        <Block label="Bidang atau kategori" className="md:col-span-2">
          <Select
            aria-label="Bidang atau kategori"
            value={get("category")}
            onChange={(e) => set({ category: e.target.value })}
          >
            <option value="">Semua bidang & kategori</option>
            {groups.map(({ root, fields }) => (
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
        </Block>
        <Block label="Status">
          <Segmented
            label="Status"
            value={get("status")}
            options={STATUS_FILTERS}
            onChange={(status) => set({ status })}
          />
        </Block>
        <Block label="Urgensi">
          <Segmented
            label="Urgensi"
            value={get("urgency")}
            options={[
              { value: "", label: "Semua" },
              { value: "high", label: "Hanya mendesak" },
            ]}
            onChange={(urgency) => set({ urgency })}
          />
        </Block>
      </div>
      <p className="text-sm text-tinta/70">
        Dokumen hanya memuat laporan di wilayah tugas akun Anda.
      </p>
      {any && <ResetButton onClick={() => set({ category: "", status: "", urgency: "" })} />}
    </>
  );
}
