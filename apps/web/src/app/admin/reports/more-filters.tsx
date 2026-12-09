"use client";

import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { inputClass } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MORE_FILTER_KEYS, WAIT_OPTIONS } from "./filter-chips";

/** Two or three mutually exclusive choices as a compact segmented control. */
function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-bold text-tinta/70">{label}</legend>
      <div className="flex gap-1 rounded-xl bg-krem/70 p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex-1 rounded-lg px-2 py-1.5 text-xs font-bold whitespace-nowrap transition",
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

/** Search volunteers who sent reports (name or member ID) and pick one. */
export function ReporterPicker({
  value,
  name,
  onChange,
  id = "mf-reporter",
}: {
  value: string;
  /** Name of the chosen reporter, when known. */
  name?: string;
  /** The chosen reporter's id and name; "" to clear. */
  onChange: (id: string, name: string) => void;
  /** Id of the search box, for its label. */
  id?: string;
}) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const results = useQuery({
    ...orpc.admin.reports.reporters.queryOptions({ input: { q: term } }),
    enabled: !value,
    staleTime: 60_000,
  });

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl bg-malam/[0.05] px-3 py-2 text-sm">
        <span className="truncate font-semibold text-malam">{name ?? "Pelapor terpilih"}</span>
        <button
          type="button"
          onClick={() => onChange("", "")}
          className="rounded-md p-1 text-tinta/65 hover:bg-ondel/10 hover:text-ondel"
          aria-label="Hapus filter pelapor"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <div>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tinta/70"
          aria-hidden="true"
        />
        <input
          id={id}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Masukkan nama atau ID Anggota pelapor"
          className={cn(inputClass, "py-2 pl-9 text-sm")}
          autoComplete="off"
        />
      </div>
      <ul className="scroll-quiet mt-1.5 max-h-44 overflow-y-auto rounded-xl ring-1 ring-malam/[0.07]">
        {results.data?.length === 0 && (
          <li className="px-3 py-2.5 text-xs text-tinta/70">Tidak ada pelapor yang cocok.</li>
        )}
        {results.data?.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onChange(r.id, r.name)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-krem/60"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-malam">{r.name}</span>
                <span className="block font-mono text-xs text-tinta/70">{r.code}</span>
              </span>
              <span className="shrink-0 text-xs text-tinta/70">{nf.format(r.reports)} laporan</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Less-used filters behind one button, with a badge counting the active ones. */
export function MoreFilters({
  get,
  set,
  reviewers,
  reporterName,
}: {
  get: (k: string) => string;
  set: (patch: Record<string, string>) => void;
  reviewers?: { id: string; name: string }[];
  reporterName?: string;
}) {
  const active = MORE_FILTER_KEYS.filter((k) => get(k)).length;
  return (
    <Popover
      label={active ? `Filter lainnya, ${active} aktif` : "Filter lainnya"}
      className="w-80 p-4"
      button={(open) => (
        <span
          className={cn(
            "inline-flex h-[42px] items-center gap-2 rounded-xl px-3.5 text-sm font-bold whitespace-nowrap text-malam ring-1 ring-malam/15 transition hover:bg-malam/5",
            (open || active > 0) && "ring-malam/40",
          )}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {/* Icon only on narrower desktops so the filter bar stays one row; the button keeps its label. */}
          <span className="hidden min-[1800px]:inline">Filter lainnya</span>
          {active > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-malam text-xs text-white">
              {active}
            </span>
          )}
        </span>
      )}
    >
      {() => (
        <div className="space-y-4">
          <div>
            <label htmlFor="mf-reporter" className="mb-1.5 block text-xs font-bold text-tinta/70">
              Pelapor
            </label>
            <ReporterPicker
              value={get("reporter")}
              name={reporterName}
              onChange={(reporter, reporterName) => set({ reporter, reporterName })}
            />
          </div>
          <div>
            <label htmlFor="mf-wait" className="mb-1.5 block text-xs font-bold text-tinta/70">
              Lama menunggu
            </label>
            <Select
              id="mf-wait"
              value={get("wait")}
              onChange={(e) => set({ wait: e.target.value })}
              className="py-2 text-sm"
            >
              <option value="">Semua laporan</option>
              {WAIT_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  Menunggu lebih dari {d} hari
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="mf-reviewer" className="mb-1.5 block text-xs font-bold text-tinta/70">
              Ditinjau oleh
            </label>
            <Select
              id="mf-reviewer"
              value={get("reviewer")}
              onChange={(e) => set({ reviewer: e.target.value })}
              className="py-2 text-sm"
            >
              <option value="">Siapa saja</option>
              <option value="me">Saya</option>
              {reviewers?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </div>
          <Segmented
            label="Lampiran"
            value={get("att")}
            onChange={(att) => set({ att })}
            options={[
              { value: "", label: "Semua" },
              { value: "with", label: "Ada" },
              { value: "without", label: "Tanpa" },
            ]}
          />
          <Segmented
            label="Periode dihitung dari"
            value={get("date")}
            onChange={(date) => set({ date })}
            options={[
              { value: "", label: "Tanggal masuk" },
              { value: "occurred", label: "Tanggal kejadian" },
            ]}
          />
          {active > 0 && (
            <button
              type="button"
              onClick={() =>
                set({
                  ...Object.fromEntries(MORE_FILTER_KEYS.map((k) => [k, ""])),
                  reporterName: "",
                })
              }
              className="w-full rounded-xl py-2 text-sm font-semibold text-ondel hover:bg-ondel/5"
            >
              Reset filter lainnya
            </button>
          )}
        </div>
      )}
    </Popover>
  );
}
