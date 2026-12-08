"use client";

import type { AssignCandidate, ReportDetail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, MessageSquarePlus, Search, Send, UserPlus, UsersRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { buttonClass, ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { initials, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

/** After a change, reload the report wherever it is shown (volunteer page or staff panel). */
function useRefreshReport() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.reports.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.admin.reports.key() }),
    ]);
}

/** Volunteers tagged to follow the report up; coordinators and admins can tag and untag. */
export function AssigneesCard({
  report,
  tone = "plain",
}: {
  report: ReportDetail;
  tone?: "plain" | "navy";
}) {
  const refresh = useRefreshReport();
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<ReportDetail["assignees"][number] | null>(null);
  const unassign = useMutation(orpc.reports.unassign.mutationOptions());

  // Nothing to show to someone who cannot tag when nobody is tagged.
  if (!report.canAssign && !report.assignees.length) return null;

  return (
    <Card
      tone={tone}
      icon={UsersRound}
      title="Pelapor ditandai"
      action={
        report.canAssign && (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition",
              tone === "navy"
                ? "bg-emas text-malam hover:bg-emas-2"
                : "bg-malam text-white hover:bg-malam-2",
            )}
          >
            <UserPlus className="size-3.5" aria-hidden="true" /> Tandai
          </button>
        )
      }
    >
      {!report.assignees.length ? (
        <p className="text-sm text-tinta/55">
          Belum ada pelapor yang ditandai. Tandai pelapor di wilayah ini untuk membantu
          menindaklanjuti.
        </p>
      ) : (
        <ul className="-my-1 divide-y divide-malam/[0.06]">
          {report.assignees.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-malam text-xs font-extrabold text-emas">
                {initials(a.name)}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-bold text-malam">{a.name}</span>
                <span className="block truncate text-xs text-tinta/55">
                  <span className="font-mono">{a.code}</span>
                  {a.regionName && ` · ${shortRegion(a.regionName)}`}
                </span>
              </span>
              {report.canAssign && (
                <button
                  type="button"
                  onClick={() => setRemoving(a)}
                  className="rounded-lg p-1.5 text-tinta/40 transition hover:bg-ondel/10 hover:text-ondel"
                  aria-label={`Lepas tanda ${a.name}`}
                  title="Lepas tanda"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {picking && (
        <PickDialog code={report.code} onClose={() => setPicking(false)} onDone={refresh} />
      )}
      <ConfirmDialog
        open={!!removing}
        onClose={() => {
          setRemoving(null);
          unassign.reset();
        }}
        onConfirm={async () => {
          if (!removing) return;
          await unassign.mutateAsync({ code: report.code, userId: removing.id });
          await refresh();
          setRemoving(null);
        }}
        title="Lepas tanda pelapor?"
        description={
          <>
            <b className="text-malam">{removing?.name}</b> tidak lagi bisa membuka laporan ini,
            kecuali laporan ini miliknya.
          </>
        }
        confirmLabel="Lepas tanda"
        danger
        pending={unassign.isPending}
        error={unassign.error ? apiErrorMessage(unassign.error, "Gagal melepas tanda.") : undefined}
      />
    </Card>
  );
}

function PickDialog({
  code,
  onClose,
  onDone,
}: {
  code: string;
  onClose: () => void;
  onDone: () => Promise<unknown>;
}) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Map<string, AssignCandidate>>(new Map());
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const list = useQuery(orpc.reports.assignCandidates.queryOptions({ input: { code, q: query } }));
  const assign = useMutation(orpc.reports.assign.mutationOptions());

  const toggle = (c: AssignCandidate) =>
    setPicked((m) => {
      const next = new Map(m);
      if (next.has(c.id)) next.delete(c.id);
      else next.set(c.id, c);
      return next;
    });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Tandai pelapor"
      description="Pelapor yang ditandai mendapat notifikasi dan dapat membuka serta mengomentari laporan ini."
      footer={
        <>
          {assign.error && (
            <p role="alert" className="mr-auto self-center text-sm font-semibold text-ondel">
              {apiErrorMessage(assign.error, "Gagal menandai pelapor.")}
            </p>
          )}
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className={buttonClass.primary}
            disabled={!picked.size || assign.isPending}
            onClick={async () => {
              await assign.mutateAsync({ code, userIds: [...picked.keys()] });
              await onDone();
              onClose();
            }}
          >
            {assign.isPending && <Spinner className="size-4" />}
            Tandai {picked.size ? `${picked.size} pelapor` : ""}
          </button>
        </>
      }
    >
      <label className="relative block">
        <span className="sr-only">Cari pelapor</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/40"
          aria-hidden="true"
        />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari berdasarkan nama atau ID Anggota"
          className={cn(inputClass, "py-2.5 pl-10 text-sm")}
        />
      </label>
      <div className="mt-3 min-h-48">
        {!list.data ? (
          <div className="flex h-48 items-center justify-center text-malam/60">
            {list.isError ? (
              <ErrorState error={list.error} onRetry={() => list.refetch()} compact />
            ) : (
              <Spinner className="size-6" />
            )}
          </div>
        ) : !list.data.length ? (
          <p className="flex h-48 items-center justify-center px-6 text-center text-sm text-tinta/55">
            {query
              ? "Tidak ada pelapor yang cocok."
              : "Tidak ada pelapor aktif lain di kecamatan ini yang bisa ditandai."}
          </p>
        ) : (
          <ul className="divide-y divide-malam/[0.06] rounded-2xl ring-1 ring-malam/[0.08]">
            {list.data.map((c) => {
              const on = picked.has(c.id);
              return (
                <li key={c.id}>
                  <label
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 transition hover:bg-krem/50 has-[:focus-visible]:bg-krem/50",
                      on && "bg-emas/[0.08]",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(c)}
                      className="peer sr-only"
                    />
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-md ring-1 transition peer-focus-visible:ring-2 peer-focus-visible:ring-emas",
                        on ? "bg-malam text-white ring-malam" : "ring-malam/25",
                      )}
                    >
                      {on && <Check className="size-3.5" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-bold text-malam">{c.name}</span>
                      <span className="block truncate text-xs text-tinta/55">
                        <span className="font-mono">{c.code}</span>
                        {c.regionName && ` · ${shortRegion(c.regionName)}`}
                      </span>
                    </span>
                    {c.sameVillage && (
                      <span className="shrink-0 rounded-full bg-kelapa/12 px-2 py-0.5 text-[11px] font-bold text-[#1d6b4c]">
                        Sekelurahan
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
}

/** Add a comment to the report's timeline. */
export function CommentForm({ code }: { code: string }) {
  const refresh = useRefreshReport();
  const [body, setBody] = useState("");
  const comment = useMutation(orpc.reports.comment.mutationOptions());
  const text = body.trim();

  return (
    <form
      className="mt-6 border-t border-malam/[0.07] pt-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (text.length < 2) return;
        await comment.mutateAsync({ code, body: text });
        setBody("");
        await refresh();
      }}
    >
      <label
        htmlFor={`comment-${code}`}
        className="flex items-center gap-2 text-sm font-bold text-malam"
      >
        <MessageSquarePlus className="size-4" aria-hidden="true" /> Tambah komentar
      </label>
      <textarea
        id={`comment-${code}`}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={2000}
        rows={3}
        placeholder="Tuliskan perkembangan atau pertanyaan terkait laporan ini"
        className={cn(inputClass, "mt-2 resize-y text-sm")}
      />
      <div className="mt-2 flex items-center gap-3">
        {comment.error ? (
          <p role="alert" className="text-sm font-semibold text-ondel">
            {apiErrorMessage(comment.error, "Komentar gagal dikirim.")}
          </p>
        ) : (
          <p className="text-xs text-tinta/45">
            Pembuat laporan, pelapor yang ditandai, dan petugas peninjau mendapat notifikasi.
          </p>
        )}
        <button
          type="submit"
          disabled={text.length < 2 || comment.isPending}
          className={cn(buttonClass.primary, "ml-auto shrink-0 px-4 py-2")}
        >
          {comment.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          Kirim
        </button>
      </div>
    </form>
  );
}
