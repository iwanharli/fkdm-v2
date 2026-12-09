"use client";

import type { ReportDetail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CopyX, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/report/status-badge";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { dateTime } from "@/lib/format";

/**
 * Reports that may describe the same incident. Shown only when there are some; an officer can
 * reject this one as a duplicate in one step (the note names the other report).
 */
export function SimilarCard({ report }: { report: ReportDetail }) {
  const queryClient = useQueryClient();
  const similar = useQuery(
    orpc.admin.reports.similar.queryOptions({ input: { code: report.code } }),
  );
  const review = useMutation(orpc.admin.reports.review.mutationOptions());
  const [error, setError] = useState<string>();
  const items = similar.data ?? [];
  if (!items.length) return null;

  const canReject = report.canReview && report.status === "submitted";
  async function rejectAsDuplicate(of: string) {
    setError(undefined);
    try {
      await review.mutateAsync({
        code: report.code,
        decision: "rejected",
        note: `Sama dengan laporan ${of} yang sudah ada.`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orpc.admin.reports.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.admin.dashboard.key() }),
      ]);
    } catch (e) {
      setError(apiErrorMessage(e, "Gagal menyimpan keputusan."));
    }
  }

  return (
    <Card
      icon={CopyX}
      title={`Kemungkinan laporan serupa (${items.length})`}
      subtitle="Pelapor sama dengan isi sama, atau bidang sama dalam 500 m dan 2 hari"
    >
      <ul className="space-y-3">
        {items.map((s) => (
          <li key={s.code} className="rounded-2xl bg-malam/[0.03] p-3 ring-1 ring-malam/[0.06]">
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/admin/reports/${s.code}`}
                className="min-w-0 font-semibold text-malam hover:text-ondel"
              >
                <span className="line-clamp-2">{s.title}</span>
              </Link>
              <StatusBadge status={s.status} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-tinta/60">
              <span className="font-mono">{s.code}</span>
              <span>{dateTime(s.createdAt)}</span>
              {s.distanceM !== null && <span>{Math.round(s.distanceM)} m dari titik ini</span>}
              {s.sameReporter ? (
                <span className="inline-flex items-center gap-1 font-semibold text-ondel">
                  <UserRound className="size-3" aria-hidden="true" /> Pelapor sama
                </span>
              ) : (
                <span>{s.reporterName}</span>
              )}
            </p>
            {canReject && s.status !== "rejected" && (
              <button
                type="button"
                disabled={review.isPending}
                onClick={() => rejectAsDuplicate(s.code)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-ondel ring-1 ring-ondel/30 transition hover:bg-ondel/5 disabled:opacity-60"
              >
                {review.isPending && <Spinner className="size-3" />}
                Tolak laporan ini sebagai ganda dari {s.code}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-ondel">
          {error}
        </p>
      )}
    </Card>
  );
}
