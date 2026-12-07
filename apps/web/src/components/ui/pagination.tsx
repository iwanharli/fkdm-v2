"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Spinner } from "./form";
import { Select } from "./select";

/** Page numbers to show: always first and last, the current page with neighbours, "…" for gaps. */
export function pageItems(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  // Near either end show five pages in a row, so a "…" never hides a single page.
  let start = page - 1;
  let end = page + 1;
  if (page <= 4) [start, end] = [2, 5];
  if (page >= pages - 3) [start, end] = [pages - 4, pages - 1];
  const items: (number | "gap")[] = [1];
  if (start > 2) items.push("gap");
  for (let i = start; i <= end; i++) items.push(i);
  if (end < pages - 1) items.push("gap");
  items.push(pages);
  return items;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  sizes = [10, 20, 50, 100],
  noun = "data",
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  sizes?: number[];
  noun?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  const btn =
    "flex size-9 items-center justify-center rounded-xl text-sm font-semibold text-malam transition hover:bg-malam/5 disabled:pointer-events-none disabled:opacity-35";

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <div className="flex items-center gap-3 text-tinta/60">
        <span>
          {total ? (
            <>
              <b className="text-malam tabular-nums">
                {nf.format(from)}–{nf.format(to)}
              </b>{" "}
              dari <b className="text-malam tabular-nums">{nf.format(total)}</b> {noun}
            </>
          ) : (
            `0 ${noun}`
          )}
        </span>
        {onPageSizeChange && (
          <Select
            aria-label="Baris per halaman"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="w-auto py-1.5 pl-3 text-xs"
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s} / halaman
              </option>
            ))}
          </Select>
        )}
      </div>

      <nav className="flex items-center gap-1 rounded-2xl bg-white p-1 ring-1 ring-malam/10" aria-label="Halaman">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onPageChange(1)} aria-label="Halaman pertama">
          <ChevronsLeft className="size-4" />
        </button>
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Sebelumnya">
          <ChevronLeft className="size-4" />
        </button>
        {pageItems(page, pages).map((item, i) =>
          item === "gap" ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: gaps have no identity of their own
            <span key={`gap-${i}`} className="px-1 text-tinta/40" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? "page" : undefined}
              aria-label={`Halaman ${item}`}
              className={cn(btn, "min-w-9 px-2 tabular-nums", item === page && "bg-malam text-white hover:bg-malam")}
            >
              {item}
            </button>
          ),
        )}
        <button type="button" className={btn} disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Berikutnya">
          <ChevronRight className="size-4" />
        </button>
        <button type="button" className={btn} disabled={page >= pages} onClick={() => onPageChange(pages)} aria-label="Halaman terakhir">
          <ChevronsRight className="size-4" />
        </button>
      </nav>
    </div>
  );
}

/**
 * Pagination as a white bar: "x–y of N" and rows per page on the left, labelled previous/next
 * with page numbers on the right.
 */
export function PagerBar({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  sizes = [10, 20, 50],
  noun = "data",
  loading = false,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  sizes?: number[];
  noun?: string;
  /** New rows are loading: a small spinner beside the summary. */
  loading?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  const step =
    "inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-malam ring-1 ring-malam/10 transition hover:bg-malam/5 disabled:pointer-events-none disabled:text-tinta/35";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3.5 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-tinta/70">
        <p className="flex items-center gap-2">
          <span>
            Menampilkan{" "}
            <b className="text-malam tabular-nums">
              {nf.format(from)}–{nf.format(to)}
            </b>{" "}
            dari <b className="text-malam tabular-nums">{nf.format(total)}</b> {noun}
          </span>
          {loading && <Spinner className="size-3.5 text-malam/60" />}
        </p>
        <label className="flex items-center gap-2">
          <Select
            aria-label="Baris per halaman"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="w-20 py-2"
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          per halaman
        </label>
      </div>
      <nav className="flex items-center gap-2" aria-label="Halaman">
        <button
          type="button"
          className={step}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" /> Sebelumnya
        </button>
        {pageItems(page, pages).map((item, i) =>
          item === "gap" ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: gaps have no identity of their own
            <span key={`gap-${i}`} className="px-1 text-tinta/40" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? "page" : undefined}
              aria-label={`Halaman ${item}`}
              className={cn(
                "flex size-10 items-center justify-center rounded-xl text-sm font-bold tabular-nums transition",
                item === page
                  ? "bg-malam text-white"
                  : "text-malam ring-1 ring-malam/10 hover:bg-malam/5",
              )}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          className={step}
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Selanjutnya <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
