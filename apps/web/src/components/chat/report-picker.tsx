"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { SharedReport } from "./matrix-client";

export const STATUS: Record<string, { label: string; className: string }> = {
  submitted: { label: "Menunggu", className: "bg-emas/20 text-[#8a5a00]" },
  accepted: { label: "Diterima", className: "bg-[#e3f4ec] text-[#1d6b4c]" },
  rejected: { label: "Ditolak", className: "bg-[#fde8ea] text-[#b81f2f]" },
};

/**
 * Picks a report to share into the room. Only reports that may go there are offered: inside the
 * room's region; for pelapor their own and not rejected; never sensitive ones. The server checks
 * the same rules again when sharing.
 */
export function ReportPicker({
  staff,
  regionCode,
  onPick,
  onClose,
}: {
  staff: boolean;
  /** The room's region: only reports inside it may be shared there. */
  regionCode: string | null;
  onPick: (r: SharedReport) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const input = {
    q: query || undefined,
    page: 1,
    pageSize: 30,
    ...(regionCode ? { regionCode } : {}),
  };
  const list = useQuery(
    staff
      ? orpc.admin.reports.list.queryOptions({ input })
      : orpc.reports.mine.queryOptions({ input }),
  );

  const shareable = (list.data?.items ?? []).filter(
    (r) => !r.sensitive && (staff || r.status !== "rejected"),
  );

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-white motion-safe:animate-[chat-in_160ms_ease-out]">
      <div className="flex items-center gap-2 border-b border-malam/[0.07] px-4 py-3">
        <h3 className="flex-1 text-sm font-extrabold text-malam">Bagikan laporan</h3>
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-lg text-tinta/60 hover:bg-krem hover:text-malam"
          aria-label="Tutup"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="px-3 py-2">
        <label htmlFor="chat-report-search" className="sr-only">
          Cari laporan
        </label>
        <div className="flex h-10 items-center gap-2 rounded-xl bg-krem px-3">
          <Search className="size-4 text-tinta/55" aria-hidden="true" />
          <input
            id="chat-report-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari kode atau judul laporan"
            className="min-w-0 flex-1 bg-transparent text-sm text-tinta outline-none placeholder:text-tinta/50"
          />
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {list.isPending ? (
          <li className="flex justify-center p-6">
            <Spinner className="size-5 text-malam/40" />
          </li>
        ) : list.isError ? (
          <li className="p-6 text-center text-sm text-tinta/60">Laporan tidak bisa dimuat.</li>
        ) : shareable.length === 0 ? (
          <li className="p-6 text-center text-sm text-tinta/60">
            {query
              ? "Tidak ada laporan yang cocok."
              : "Tidak ada laporan di wilayah ruang ini yang bisa dibagikan."}
          </li>
        ) : (
          shareable.map((r) => {
            const st = STATUS[r.status];
            return (
              <li key={r.code}>
                <button
                  type="button"
                  onClick={() => onPick({ code: r.code })}
                  className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left hover:bg-krem"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#fde8ea] text-[#b81f2f]">
                    <FileText className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-xs font-bold text-tinta/60">{r.code}</span>
                      {st && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-px text-[10px] font-bold",
                            st.className,
                          )}
                        >
                          {st.label}
                        </span>
                      )}
                    </span>
                    <span className="line-clamp-2 text-sm font-semibold text-malam">{r.title}</span>
                    <span className="block truncate text-xs text-tinta/60">{r.regionName}</span>
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
