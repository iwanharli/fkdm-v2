"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { nf } from "@/lib/format";
import { useReportNeighbors } from "@/lib/report-nav";
import { cn } from "@/lib/utils";

const step =
  "inline-flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-bold transition ring-1 ring-malam/10";

/**
 * Previous and next report still waiting for review, in the list the officer came from (same
 * filters and order), with the position and the ← → keys. Hidden when opened from elsewhere.
 */
export function ReportStepper({ code }: { code: string }) {
  const router = useRouter();
  const nav = useReportNeighbors(code);
  const prev = nav?.prev;
  const next = nav?.next;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable], [role='dialog']")) return;
      if (e.key === "ArrowLeft" && prev) router.push(`/admin/reports/${prev}`, { scroll: true });
      if (e.key === "ArrowRight" && next) router.push(`/admin/reports/${next}`, { scroll: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, router]);

  if (!nav) return null;
  const link = (to: string | undefined, label: string, children: React.ReactNode) =>
    to ? (
      <Link
        href={`/admin/reports/${to}`}
        className={cn(step, "bg-white text-malam hover:bg-krem")}
        aria-label={label}
        title={`${label} (tombol ${label.includes("sebelumnya") ? "←" : "→"})`}
      >
        {children}
      </Link>
    ) : (
      <span className={cn(step, "cursor-not-allowed bg-white/60 text-tinta/35")} aria-hidden="true">
        {children}
      </span>
    );

  return (
    <nav aria-label="Pindah laporan" className="flex items-center gap-1.5">
      {link(
        prev,
        "Laporan menunggu sebelumnya",
        <ChevronLeft className="size-4" aria-hidden="true" />,
      )}
      <span className="min-w-20 text-center text-xs leading-tight font-semibold text-tinta/65 tabular-nums">
        {nav.position
          ? `${nf.format(nav.position)} / ${nf.format(nav.total)}`
          : nf.format(nav.total)}
        <span className="block text-[10px] font-medium text-tinta/50">menunggu</span>
      </span>
      {link(
        next,
        "Laporan menunggu berikutnya",
        <>
          {nav.position ? "Berikutnya" : "Laporan menunggu"}
          <ChevronRight className="size-4" aria-hidden="true" />
        </>,
      )}
    </nav>
  );
}
