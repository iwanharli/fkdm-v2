"use client";

import type { ReactTable } from "@tanstack/react-table";
import type { RowData, TableFeatures } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Per-column presentation, set through `meta` in column definitions. */
export type ColumnMeta = { align?: "start" | "end" | "center"; className?: string; headerClassName?: string };

// The sorting API exists only when rowSortingFeature is registered; read it through this view.
type SortableColumn = {
  getCanSort?: () => boolean;
  getIsSorted?: () => false | "asc" | "desc";
  getToggleSortingHandler?: () => ((event: unknown) => void) | undefined;
  columnDef: { meta?: ColumnMeta };
};

const alignClass = (meta?: ColumnMeta) =>
  meta?.align === "end" ? "text-right" : meta?.align === "center" ? "text-center" : "text-left";

/**
 * Renders a TanStack table: sortable headers (click to cycle asc/desc), hover rows, empty state.
 * The page creates the table, so it decides whether sorting/paging happen in the browser or on the server.
 */
export function DataTable<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  loading = false,
  empty = "Tidak ada data.",
  onRowClick,
  rowClassName,
}: {
  // biome-ignore lint/suspicious/noExplicitAny: any selected-state shape is fine for rendering
  table: ReactTable<TFeatures, TData, any>;
  /** Dims the rows while new data loads, keeping the previous page on screen. */
  loading?: boolean;
  empty?: ReactNode;
  onRowClick?: (row: TData) => void;
  rowClassName?: (row: TData) => string | undefined;
}) {
  const rows = table.getRowModel().rows;
  return (
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07]">
      {/* No scroll box: only the page scrolls. */}
      <table className="w-full text-left text-sm">
          <thead className="border-b border-malam/[0.08] bg-[#eef1f7] text-xs font-bold tracking-wide text-tinta/60 uppercase">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const column = header.column as unknown as SortableColumn;
                  const meta = column.columnDef.meta;
                  const sortable = column.getCanSort?.() ?? false;
                  const sorted = column.getIsSorted?.() ?? false;
                  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                      className={cn("px-3 py-3 whitespace-nowrap first:pl-5 last:pr-5", alignClass(meta), meta?.headerClassName)}
                    >
                      {header.isPlaceholder ? null : sortable ? (
                        <button
                          type="button"
                          onClick={column.getToggleSortingHandler?.()}
                          className={cn(
                            "group inline-flex items-center gap-1.5 rounded-md uppercase transition hover:text-malam",
                            meta?.align === "end" && "flex-row-reverse",
                            sorted && "text-malam",
                          )}
                        >
                          <table.FlexRender header={header} />
                          <Icon
                            className={cn("size-3.5", sorted ? "text-ondel" : "opacity-40 group-hover:opacity-80")}
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className={cn("divide-y divide-malam/[0.06] transition-opacity", loading && "opacity-50")}>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={table.getAllLeafColumns().length} className="px-5 py-16 text-center text-tinta/60">
                  <Inbox className="mx-auto mb-2 size-8" aria-hidden="true" />
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn("transition hover:bg-krem/45", onRowClick && "cursor-pointer", rowClassName?.(row.original))}
                >
                  {row.getAllCells().map((cell) => {
                    const meta = (cell.column as unknown as SortableColumn).columnDef.meta;
                    return (
                      <td key={cell.id} className={cn("px-3 py-3 align-middle first:pl-5 last:pr-5", alignClass(meta), meta?.className)}>
                        <table.FlexRender cell={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
      </table>
    </div>
  );
}
