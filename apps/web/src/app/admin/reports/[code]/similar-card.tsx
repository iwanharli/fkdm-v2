"use client";

import type { ReportDetail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CopyX, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/report/status-badge";
import { Card } from "@/components/ui/card";
import { inputClass, Spinner } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Why a report showed up as similar, in short tags an officer can weigh. */
function Reasons({
  s,
}: {
  s: {
    titleSimilarity: number;
    textSimilarity: number;
    sameCategory: boolean;
    distanceM: number | null;
    sameReporter: boolean;
    reporterName: string;
  };
}) {
  const tags = [
    s.titleSimilarity >= 0.3 && `Judul mirip ${pct(s.titleSimilarity)}`,
    s.textSimilarity >= 0.3 && `Uraian mirip ${pct(s.textSimilarity)}`,
    s.sameCategory && "Kategori sama",
    s.distanceM !== null && `${Math.round(s.distanceM)} m dari titik ini`,
  ].filter(Boolean) as string[];
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
      {tags.map((t) => (
        <span
          key={t}
          className="rounded-full bg-white px-2 py-0.5 font-semibold text-tinta/75 ring-1 ring-malam/[0.08]"
        >
          {t}
        </span>
      ))}
      {s.sameReporter ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-ondel/10 px-2 py-0.5 font-bold text-ondel">
          <UserRound className="size-3" aria-hidden="true" /> Pelapor sama
        </span>
      ) : (
        <span className="text-tinta/60">{s.reporterName}</span>
      )}
    </div>
  );
}

/**
 * Reports that may describe the same incident (within 2 days), to decide them together with this
 * one: accept a similar report too, or reject it as a duplicate of this one. Each item says why
 * it matched; only reports still waiting get the two buttons.
 */
export function SimilarCard({ report }: { report: ReportDetail }) {
  const queryClient = useQueryClient();
  const similar = useQuery(
    orpc.admin.reports.similar.queryOptions({ input: { code: report.code } }),
  );
  const review = useMutation(orpc.admin.reports.review.mutationOptions());
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState<{ code: string; decision: "accepted" | "rejected" } | null>(
    null,
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const items = similar.data ?? [];
  if (!items.length) return null;

  // An accepted report's follow-up note is the natural note for the same incident.
  const acceptNote =
    report.status === "accepted"
      ? (report.events.findLast((e) => e.toStatus === "accepted")?.body ?? "")
      : "";
  const defaults = {
    accepted: acceptNote || `Ditindaklanjuti bersama laporan ${report.code}.`,
    rejected: `Sama dengan laporan ${report.code} yang sudah ada.`,
  };

  function open(code: string, decision: "accepted" | "rejected") {
    setError(undefined);
    setForm({ code, decision });
    setNote(defaults[decision]);
  }

  async function decide() {
    if (!form) return;
    setBusy(form.code);
    setError(undefined);
    try {
      await review.mutateAsync({ code: form.code, decision: form.decision, note: note.trim() });
      setForm(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orpc.admin.reports.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.admin.dashboard.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.admin.queue.key() }),
      ]);
    } catch (e) {
      setError(apiErrorMessage(e, "Gagal menyimpan keputusan."));
    } finally {
      setBusy(null);
    }
  }

  const waiting = items.filter((s) => s.status === "submitted").length;
  return (
    <Card
      icon={CopyX}
      title={`Kemungkinan laporan serupa (${items.length})`}
      subtitle={
        waiting && report.canReview
          ? `${waiting} masih menunggu: terima juga atau tolak sebagai ganda dari ${report.code}`
          : "Dalam 2 hari: isi mirip dari pelapor sama, atau kategori sama dalam 300 m dengan isi mirip"
      }
    >
      <ul className="space-y-3">
        {items.map((s) => {
          const editing = form?.code === s.code;
          const canDecide = report.canReview && s.status === "submitted";
          return (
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
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-tinta/70">
                <span className="font-mono">{s.code}</span>
                <span>{dateTime(s.createdAt)}</span>
              </p>
              <Reasons s={s} />

              {canDecide && !editing && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => open(s.code, "accepted")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1d6b4c] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#175a40] disabled:opacity-60"
                  >
                    <Check className="size-3.5" aria-hidden="true" /> Terima juga
                  </button>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => open(s.code, "rejected")}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-ondel ring-1 ring-ondel/30 transition hover:bg-ondel/5 disabled:opacity-60"
                  >
                    <X className="size-3.5" aria-hidden="true" /> Tolak sebagai ganda
                  </button>
                </div>
              )}

              {editing && form && (
                <div className="mt-2.5 rounded-xl bg-white p-3 ring-1 ring-malam/[0.08]">
                  <label htmlFor={`note-${s.code}`} className="text-xs font-bold text-malam">
                    {form.decision === "accepted"
                      ? `Terima ${s.code}: tindak lanjut untuk pelapor`
                      : `Tolak ${s.code}: alasan untuk pelapor`}
                  </label>
                  <textarea
                    id={`note-${s.code}`}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    className={cn(inputClass, "mt-1.5 text-sm")}
                  />
                  <div className="mt-2 flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setForm(null)}
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-tinta/70 hover:bg-krem"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={busy === s.code}
                      onClick={decide}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60",
                        form.decision === "accepted"
                          ? "bg-[#1d6b4c] hover:bg-[#175a40]"
                          : "bg-ondel hover:bg-ondel-2",
                      )}
                    >
                      {busy === s.code && <Spinner className="size-3" />}
                      {form.decision === "accepted" ? "Terima laporan" : "Tolak sebagai ganda"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-ondel">
          {error}
        </p>
      )}
    </Card>
  );
}
