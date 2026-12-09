"use client";

import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { STATUS_LABEL } from "@/components/report/status-badge";
import { orpc } from "@/lib/api";
import { ago } from "@/lib/format";

/**
 * Recent reports of the same kind near the chosen point (48 hours, 500 m), so the reporter can
 * tell whether it is already known. Kind, status, time and distance only: no titles or names.
 */
export function NearbyWarning({
  categoryId,
  point,
}: {
  categoryId: string | undefined;
  point: { lat: number; lng: number } | null | undefined;
}) {
  const ready = !!categoryId && !!point;
  const q = useQuery({
    ...orpc.reports.nearby.queryOptions({
      input: {
        categoryId: categoryId ?? "",
        // Rounded (~10 m) so dragging the pin a little does not ask again.
        lat: Number((point?.lat ?? 0).toFixed(4)),
        lng: Number((point?.lng ?? 0).toFixed(4)),
      },
    }),
    enabled: ready,
    staleTime: 60_000,
  });
  const found = q.data ?? [];
  if (!ready || !found.length) return null;
  return (
    <div className="appear rounded-2xl bg-emas/15 p-4 text-sm text-malam ring-1 ring-emas/40">
      <p className="flex items-start gap-2.5 font-bold">
        <Copy className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
        Mungkin sudah dilaporkan: {found.length} laporan serupa dalam 48 jam terakhir di sekitar
        titik ini.
      </p>
      <ul className="mt-3 space-y-1.5 pl-6.5">
        {found.map((r) => (
          <li
            key={`${r.createdAt.toISOString()}-${r.distanceM}`}
            className="flex flex-wrap items-center gap-x-2 text-tinta/80"
          >
            <span className="font-semibold text-malam">{r.categoryName ?? "Laporan"}</span>
            <span aria-hidden="true">·</span>
            <span>{Math.round(r.distanceM)} m dari titik ini</span>
            <span aria-hidden="true">·</span>
            <span>{ago(r.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{STATUS_LABEL[r.status]}</span>
            {r.mine && (
              <span className="rounded-full bg-malam px-2 py-0.5 text-[11px] font-bold text-white">
                Laporan Anda
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 pl-6.5 text-xs leading-relaxed text-tinta/75">
        Bila kejadiannya sama, petugas sudah menerimanya dan Anda tidak perlu melapor lagi.
        Lanjutkan bila ini kejadian lain atau ada perkembangan baru yang penting.
      </p>
    </div>
  );
}
