"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import type { Dataset } from "@/app/admin/export/export-config";
import { handOver } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

/** sessionStorage key: the dataset the export page should open with (then at its filter step). */
export const EXPORT_HANDOVER = "export-dataset";

const LABEL: Record<Dataset, string> = {
  reports: "Ekspor laporan",
  analysis: "Ekspor analisis sebagai PDF",
  users: "Ekspor pengguna",
  audit: "Ekspor log audit",
};

/** Opens the export page for one dataset, with the filters of the page it is on. */
export function ExportLink({
  dataset,
  className,
  compact = false,
  prepare,
  label,
}: {
  dataset: Dataset;
  /** Runs before leaving, e.g. to set the filters the export should start with. */
  prepare?: () => void;
  /** Text instead of "Ekspor". */
  label?: string;
  className?: string;
  /** Icon only below 2xl, so a filter bar stays one row on laptops. */
  compact?: boolean;
}) {
  return (
    <Link
      href="/admin/export"
      onClick={() => {
        prepare?.();
        handOver(EXPORT_HANDOVER, dataset);
      }}
      title={LABEL[dataset]}
      aria-label={LABEL[dataset]}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold whitespace-nowrap text-malam ring-1 ring-malam/15 transition hover:bg-malam hover:text-white",
        className,
      )}
    >
      <Download className="size-4" aria-hidden="true" />
      <span className={cn(compact && "hidden min-[1800px]:inline")}>{label ?? "Ekspor"}</span>
    </Link>
  );
}
