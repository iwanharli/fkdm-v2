"use client";

import type { ReportDetail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CircleCheck, CircleX, Lock, Mail, Phone } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Attachments, Info, LocationCard, Timeline } from "@/components/report/parts";
import { STATUS_LABEL, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { Card } from "@/components/ui/card";
import { Spinner, Textarea } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ReportDetailView() {
  const { code } = useParams<{ code: string }>();
  const report = useQuery({
    ...orpc.admin.reports.get.queryOptions({ input: { code } }),
    retry: false,
  });
  const loaded = !!report.data;

  // "#tinjauan" (the review shortcut in the list) scrolls to whichever review panel is visible:
  // the page renders one for narrow and one for wide screens.
  useEffect(() => {
    if (!loaded || window.location.hash !== "#tinjauan") return;
    const panel = [...document.querySelectorAll<HTMLElement>("[data-review-panel]")].find(
      (el) => el.offsetParent !== null,
    );
    panel?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loaded]);

  if (report.isError) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <p className="text-xl font-extrabold text-malam">Laporan tidak ditemukan</p>
        <p className="mt-2 text-tinta/60">
          Laporan ini tidak ada atau berada di luar wilayah Anda.
        </p>
        <Link
          href="/admin/reports"
          className="mt-6 inline-block font-bold text-ondel hover:underline"
        >
          ← Kembali ke daftar laporan
        </Link>
      </div>
    );
  }
  if (!report.data) {
    return (
      <div className="flex h-80 items-center justify-center text-malam/60">
        <Spinner className="size-7" />
      </div>
    );
  }

  const r = report.data;
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/reports"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-tinta/60 hover:text-malam"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Semua laporan
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusBadge status={r.status} />
          {r.urgency === "high" && <UrgentBadge />}
          <span className="font-mono text-sm text-tinta/50">{r.code}</span>
          {r.legacyCode && (
            <span className="font-mono text-xs text-tinta/40">(v1: {r.legacyCode})</span>
          )}
        </div>
        <h1 className="mt-2 max-w-4xl text-2xl font-extrabold tracking-tight text-balance text-malam sm:text-3xl">
          {r.title}
        </h1>
        <p className="mt-2 text-sm text-tinta/60">
          Kejadian {dateTime(r.occurredAt)} · Dilaporkan {dateTime(r.createdAt)}
        </p>
      </div>

      {/* The review is the main action: right under the title on phones, in the side column on wide screens. */}
      <div className="xl:hidden" data-review-panel>
        <ReviewPanel report={r} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <Card title="Uraian kejadian">
            <p className="leading-relaxed whitespace-pre-wrap text-tinta/85">{r.description}</p>
            {(r.suggestedAction || r.stakeholder) && (
              <dl className="mt-6 grid gap-4 border-t border-malam/[0.07] pt-5 sm:grid-cols-2">
                {r.suggestedAction && <Info label="Usulan penanganan" value={r.suggestedAction} />}
                {r.stakeholder && <Info label="Pihak terkait" value={r.stakeholder} />}
              </dl>
            )}
          </Card>

          <Card title={`Lampiran (${r.attachments.length})`}>
            <Attachments items={r.attachments} />
          </Card>

          <Card title="Riwayat">
            <Timeline events={r.events} />
          </Card>
        </div>

        <aside className="space-y-6">
          <div className="hidden xl:block" data-review-panel>
            <ReviewPanel report={r} />
          </div>

          <LocationCard report={r} />

          <Card title="Kategori">
            {r.categoryPath.length ? (
              <ol className="space-y-2">
                {r.categoryPath.map((c, i) => (
                  <li
                    key={c.code}
                    className="flex items-center gap-2 text-sm"
                    style={{ paddingLeft: i * 14 }}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: c.color ?? "#9aa0ad" }}
                    />
                    <span
                      className={
                        i === r.categoryPath.length - 1 ? "font-bold text-malam" : "text-tinta/65"
                      }
                    >
                      {c.name}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-tinta/50">Tanpa kategori</p>
            )}
            {r.customCategory && (
              <p className="mt-3 text-sm text-tinta/65">Kategori lain: {r.customCategory}</p>
            )}
          </Card>

          <Card title="Pelapor">
            <p className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-malam font-extrabold text-emas">
                {r.reporter.name.trim().charAt(0).toUpperCase()}
              </span>
              <span>
                <b className="block text-malam">{r.reporter.name}</b>
                <span className="font-mono text-xs text-tinta/50">{r.reporter.code}</span>
              </span>
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <a
                  href={`mailto:${r.reporter.email}`}
                  className="inline-flex items-center gap-2 text-malam hover:text-ondel"
                >
                  <Mail className="size-4 text-tinta/45" aria-hidden="true" /> {r.reporter.email}
                </a>
              </li>
              {r.reporter.phone && (
                <li>
                  <a
                    href={`tel:${r.reporter.phone}`}
                    className="inline-flex items-center gap-2 text-malam hover:text-ondel"
                  >
                    <Phone className="size-4 text-tinta/45" aria-hidden="true" /> {r.reporter.phone}
                  </a>
                </li>
              )}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ReviewPanel({ report }: { report: ReportDetail }) {
  const queryClient = useQueryClient();
  const [decision, setDecision] = useState<"accepted" | "rejected" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState(report.status === "submitted");
  const review = useMutation(orpc.admin.reports.review.mutationOptions());

  async function submit() {
    if (!decision) return;
    setError(undefined);
    try {
      await review.mutateAsync({ code: report.code, decision, note });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orpc.admin.reports.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.admin.dashboard.key() }),
      ]);
      setDecision(null);
      setNote("");
      setEditing(false);
    } catch (e) {
      setError(apiErrorMessage(e, "Gagal menyimpan keputusan."));
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-malam text-white">
      <div className="p-6">
        <p className="text-xs font-bold tracking-[0.25em] text-emas uppercase">Tinjauan</p>
        {report.reviewer && (
          <p className="mt-3 text-sm text-white/75">
            {report.status === "submitted" ? "Ditinjau" : STATUS_LABEL[report.status]} oleh{" "}
            <b className="text-white">{report.reviewer.name}</b>
            {report.reviewer.reviewedAt && <> · {dateTime(report.reviewer.reviewedAt)}</>}
          </p>
        )}

        {!report.canReview ? (
          <p className="mt-3 flex items-start gap-2 text-sm text-white/70">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Peran Pemantau hanya
            dapat melihat laporan.
          </p>
        ) : !editing ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="mt-4 rounded-full border border-white/25 px-4 py-2 text-sm font-semibold transition hover:border-white/60"
          >
            Ubah keputusan
          </button>
        ) : (
          <div className="mt-4 space-y-4">
            {report.status === "submitted" && (
              <p className="text-sm text-white/70">
                Periksa uraian, lokasi, dan lampiran, lalu putuskan.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    value: "accepted",
                    label: "Terima",
                    icon: CircleCheck,
                    on: "bg-kelapa text-white ring-kelapa",
                  },
                  {
                    value: "rejected",
                    label: "Tolak",
                    icon: CircleX,
                    on: "bg-ondel text-white ring-ondel",
                  },
                ] as const
              )
                .filter((o) => o.value !== report.status)
                .map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={decision === o.value}
                    onClick={() => setDecision(o.value)}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl py-3 font-bold ring-1 transition",
                      decision === o.value
                        ? o.on
                        : "bg-white/5 text-white ring-white/15 hover:bg-white/10",
                    )}
                  >
                    <o.icon className="size-4" aria-hidden="true" /> {o.label}
                  </button>
                ))}
            </div>
            {decision && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-3"
              >
                <label htmlFor="review-note" className="block text-sm font-bold">
                  {decision === "rejected" ? "Alasan penolakan" : "Catatan tindak lanjut"}{" "}
                  <span className="font-normal text-white/50">
                    {decision === "rejected" ? "wajib" : "opsional"}
                  </span>
                </label>
                <Textarea
                  id="review-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={1000}
                  placeholder={
                    decision === "rejected"
                      ? "Mis. bukan kewenangan FKDM"
                      : "Mis. diteruskan ke Polsek Setiabudi"
                  }
                  className="min-h-24 border-white/15 bg-white/[0.06] text-white placeholder:text-white/35"
                />
                <p className="text-xs text-white/50">Catatan ini terlihat oleh pelapor.</p>
                {error && (
                  <p role="alert" className="text-sm font-semibold text-[#ff9aa5]">
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  onClick={submit}
                  disabled={review.isPending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emas py-3 font-bold text-malam transition hover:bg-emas-2 disabled:opacity-70"
                >
                  {review.isPending && <Spinner className="size-4" />}
                  Simpan keputusan
                </button>
              </motion.div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
