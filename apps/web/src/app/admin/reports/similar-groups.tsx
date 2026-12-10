"use client";

import type { ReportsListInput } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Crown, Paperclip, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { ReportsTableSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { ago, nf } from "@/lib/format";
import { cn } from "@/lib/utils";

type Input = Omit<ReportsListInput, "page" | "pageSize">;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** A little line about a report: code, when, where, what, who, photos. */
function Meta({
  r,
}: {
  r: {
    code: string;
    createdAt: Date;
    regionName: string;
    categoryName: string | null;
    reporterName: string;
    attachments: number;
  };
}) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-tinta/65">
      <span className="font-mono">{r.code}</span>
      <span>{ago(r.createdAt)}</span>
      <span>{r.regionName}</span>
      {r.categoryName && <span>{r.categoryName}</span>}
      <span className="inline-flex items-center gap-1">
        <UserRound className="size-3" aria-hidden="true" />
        {r.reporterName}
      </span>
      {r.attachments > 0 && (
        <span className="inline-flex items-center gap-1">
          <Paperclip className="size-3" aria-hidden="true" />
          {r.attachments}
        </span>
      )}
    </p>
  );
}

/**
 * The admin report list as groups of similar reports: the earliest report of each group on top,
 * the others under it with why they matched. Decide a whole group at once (accept all) or
 * reject members one by one as duplicates of the main report.
 */
export function SimilarGroups({ input, canReview }: { input: Input; canReview: boolean }) {
  const queryClient = useQueryClient();
  const groups = useQuery(orpc.admin.reports.similarGroups.queryOptions({ input }));
  const review = useMutation(orpc.admin.reports.review.mutationOptions());
  const [form, setForm] = useState<{ key: string; kind: "all" | "one"; codes: string[] } | null>(
    null,
  );
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (groups.isError) return <ErrorState error={groups.error} onRetry={() => groups.refetch()} />;
  if (!groups.data) return <ReportsTableSkeleton />;
  const list = groups.data.groups;
  if (!list.length)
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white text-center text-tinta/70 ring-1 ring-malam/[0.07]">
        <Copy className="size-9" aria-hidden="true" />
        <p>Tidak ada laporan yang mirip satu sama lain pada filter ini.</p>
      </div>
    );

  function open(key: string, kind: "all" | "one", codes: string[], text: string) {
    setError(null);
    setForm({ key, kind, codes });
    setNote(text);
  }

  async function decide() {
    if (!form) return;
    setBusy(true);
    setError(null);
    const decision = form.kind === "all" ? "accepted" : "rejected";
    try {
      for (const [i, code] of form.codes.entries()) {
        if (form.codes.length > 1) setProgress(`${i + 1} dari ${form.codes.length}`);
        await review.mutateAsync({ code, decision, note: note.trim() });
      }
      setForm(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orpc.admin.reports.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.admin.queue.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.admin.dashboard.key() }),
      ]);
    } catch (e) {
      setError(apiErrorMessage(e, "Gagal menyimpan keputusan."));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  const noteForm = (key: string) =>
    form?.key === key && (
      <div className="mt-3 rounded-xl bg-krem/70 p-3 ring-1 ring-malam/[0.06]">
        <label htmlFor={`note-${key}`} className="text-xs font-bold text-malam">
          {form.kind === "all"
            ? `Terima ${form.codes.length} laporan: tindak lanjut untuk para pelapor`
            : "Tolak sebagai ganda: alasan untuk pelapor"}
        </label>
        <textarea
          id={`note-${key}`}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={cn(inputClass, "mt-1.5 text-sm")}
        />
        {error && (
          <p role="alert" className="mt-1.5 text-xs font-semibold text-ondel">
            {error}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
          {progress && <span className="mr-auto text-xs text-tinta/65">Menyimpan {progress}…</span>}
          <button
            type="button"
            onClick={() => setForm(null)}
            disabled={busy}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-tinta/70 hover:bg-white"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={decide}
            disabled={busy}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-60",
              form.kind === "all" ? "bg-[#1d6b4c] hover:bg-[#175a40]" : "bg-ondel hover:bg-ondel-2",
            )}
          >
            {busy && <Spinner className="size-3" />}
            {form.kind === "all" ? "Terima semua" : "Tolak sebagai ganda"}
          </button>
        </div>
      </div>
    );

  const reports = list.reduce((n, g) => n + 1 + g.members.length, 0);
  return (
    <div className="space-y-4">
      <p className="text-sm text-tinta/70">
        <b className="text-malam">{nf.format(list.length)} kelompok</b> berisi {nf.format(reports)}{" "}
        laporan yang kemungkinan kejadian yang sama. Laporan utama adalah yang paling awal masuk.
      </p>
      {list.map((g) => {
        const all = [g.main, ...g.members];
        const waiting = all.filter((r) => r.status === "submitted").map((r) => r.code);
        const reporters = new Set(all.map((r) => r.reporterName)).size;
        return (
          <section
            key={g.main.code}
            aria-label={`Kelompok laporan mirip ${g.main.code}`}
            className="overflow-hidden rounded-2xl bg-white ring-1 ring-malam/[0.07]"
          >
            <div className="border-b border-malam/[0.06] bg-emas/[0.08] p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emas px-2 py-0.5 text-[11px] font-bold text-[#0b1736]">
                      <Crown className="size-3" aria-hidden="true" /> Laporan utama
                    </span>
                    <StatusBadge status={g.main.status} />
                    {all.some((r) => r.urgency === "high") && <UrgentBadge />}
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-malam ring-1 ring-malam/10">
                      {all.length} laporan · {reporters} pelapor
                    </span>
                  </div>
                  <Link
                    href={`/admin/reports/${g.main.code}`}
                    className="mt-1.5 block font-bold text-malam hover:text-ondel"
                  >
                    {g.main.title}
                  </Link>
                  <Meta r={g.main} />
                </div>
                {canReview && waiting.length > 0 && form?.key !== g.main.code && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      open(
                        g.main.code,
                        "all",
                        waiting,
                        `Ditindaklanjuti bersama laporan serupa (laporan utama ${g.main.code}).`,
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1d6b4c] px-3.5 py-2 text-sm font-bold text-white transition hover:bg-[#175a40] disabled:opacity-60"
                  >
                    <Check className="size-4" aria-hidden="true" /> Terima semua ({waiting.length})
                  </button>
                )}
              </div>
              {noteForm(g.main.code)}
            </div>
            <ul className="divide-y divide-malam/[0.06]">
              {g.members.map((m) => {
                const tags = [
                  m.titleSimilarity >= 0.3 && `Judul mirip ${pct(m.titleSimilarity)}`,
                  m.textSimilarity >= 0.3 && `Uraian mirip ${pct(m.textSimilarity)}`,
                  m.sameCategory && "Kategori sama",
                  m.distanceM !== null && `${Math.round(m.distanceM)} m`,
                  m.sameReporter && "Pelapor sama",
                  !m.viaMain && "Mirip lewat laporan lain di kelompok",
                ].filter(Boolean) as string[];
                return (
                  <li key={m.code} className="p-4 pl-6">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={m.status} />
                          {m.urgency === "high" && <UrgentBadge />}
                        </div>
                        <Link
                          href={`/admin/reports/${m.code}`}
                          className="mt-1 block font-semibold text-malam hover:text-ondel"
                        >
                          {m.title}
                        </Link>
                        <Meta r={m} />
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {tags.map((t) => (
                            <span
                              key={t}
                              className="rounded-full bg-krem px-2 py-0.5 text-[11px] font-semibold text-tinta/75"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                      {canReview && m.status === "submitted" && form?.key !== m.code && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            open(
                              m.code,
                              "one",
                              [m.code],
                              `Sama dengan laporan ${g.main.code} yang sudah ada.`,
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-ondel ring-1 ring-ondel/30 transition hover:bg-ondel/5 disabled:opacity-60"
                        >
                          <X className="size-3.5" aria-hidden="true" /> Tolak sebagai ganda
                        </button>
                      )}
                    </div>
                    {noteForm(m.code)}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
