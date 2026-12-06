"use client";

import type { ReportDetail } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  ExternalLink,
  FileText,
  Flag,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  UserRound,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { dateTime, shortRegion } from "@/components/admin/format";
import { StatusBadge, UrgentBadge } from "@/components/admin/status-badge";
import { Spinner, Textarea } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { cn } from "@/lib/utils";

const ReportMap = dynamic(() => import("@/components/map/report-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-malam/50">
      <Spinner />
    </div>
  ),
});

export function ReportDetailView() {
  const { code } = useParams<{ code: string }>();
  const report = useQuery({
    ...orpc.admin.reports.get.queryOptions({ input: { code } }),
    retry: false,
  });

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
      <div className="xl:hidden">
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
          <div className="hidden xl:block">
            <ReviewPanel report={r} />
          </div>

          <Card title="Lokasi" padded={false}>
            {r.location ? (
              <div className="h-64 overflow-hidden">
                <ReportMap incident={r.location} reporter={r.reporterLocation} />
              </div>
            ) : (
              <p className="px-6 text-sm text-tinta/50">Laporan v1 ini tidak memiliki titik GPS.</p>
            )}
            <div className="space-y-3 p-6 pt-4 text-sm">
              <p className="flex gap-2 text-malam">
                <MapPin className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
                <span>
                  <b>{r.locationText}</b>
                  <br />
                  <span className="text-tinta/60">
                    {r.regionPath.map((g) => shortRegion(g.name)).join(" › ")}
                  </span>
                </span>
              </p>
              {r.distanceM !== null && (
                <p className="rounded-xl bg-krem px-3 py-2 text-tinta/70">
                  Titik kejadian <b className="text-malam">{Math.round(r.distanceM)} m</b> dari
                  posisi pelapor
                  {r.reporterLocation?.accuracy != null && (
                    <> (akurasi GPS ±{Math.round(r.reporterLocation.accuracy)} m)</>
                  )}
                  .
                </p>
              )}
              {r.location && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${r.location.lat},${r.location.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-malam hover:text-ondel"
                >
                  Buka di Google Maps <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </Card>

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

function Card({
  title,
  children,
  padded = true,
}: {
  title: string;
  children: React.ReactNode;
  padded?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07] shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)]">
      <h2 className={cn("font-extrabold text-malam", padded ? "px-6 pt-5" : "px-6 py-5")}>
        {title}
      </h2>
      <div className={padded ? "p-6 pt-4" : ""}>{children}</div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-tinta/50">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-tinta/85">{value}</dd>
    </div>
  );
}

function Attachments({ items }: { items: ReportDetail["attachments"] }) {
  const images = items.filter((a) => a.mimeType.startsWith("image/"));
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % images.length));
      if (e.key === "ArrowLeft")
        setOpen((i) => (i === null ? i : (i - 1 + images.length) % images.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, images.length]);

  if (!items.length) return <p className="text-sm text-tinta/50">Tidak ada lampiran.</p>;
  const current = open === null ? null : images[open];

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((a) => {
          const url = API_URL + a.url;
          const imageIndex = images.indexOf(a);
          return (
            <li key={a.id}>
              {imageIndex >= 0 ? (
                <button
                  type="button"
                  onClick={() => setOpen(imageIndex)}
                  className="group block w-full overflow-hidden rounded-2xl ring-1 ring-malam/10"
                  aria-label={`Lihat ${a.name}`}
                >
                  {/* biome-ignore lint/performance/noImgElement: authenticated API file, not a static asset */}
                  <img
                    src={url}
                    alt={a.name}
                    loading="lazy"
                    className="aspect-square w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </button>
              ) : (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl bg-krem px-3 text-center ring-1 ring-malam/10 transition hover:bg-krem-2"
                >
                  <FileText className="size-9 text-malam/60" aria-hidden="true" />
                  <span className="line-clamp-2 text-xs font-semibold text-malam">{a.name}</span>
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <AnimatePresence>
        {current && open !== null && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-malam/90 p-4 backdrop-blur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            // Close when the dark backdrop itself is clicked, not the photo or the buttons.
            onClick={(e) => e.target === e.currentTarget && setOpen(null)}
            role="dialog"
            aria-modal="true"
            aria-label={current.name}
          >
            {/* biome-ignore lint/performance/noImgElement: authenticated API file, not a static asset */}
            <img
              src={API_URL + current.url}
              alt={current.name}
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <p className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-4 py-1.5 text-sm text-white">
              {current.name} · {open + 1}/{images.length}
            </p>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="absolute top-5 right-5 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"
              aria-label="Tutup"
            >
              <X className="size-5" />
            </button>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  className="absolute left-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
                  aria-label="Sebelumnya"
                  onClick={() => setOpen((open - 1 + images.length) % images.length)}
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  className="absolute right-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
                  aria-label="Berikutnya"
                  onClick={() => setOpen((open + 1) % images.length)}
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const EVENT = {
  created: { icon: Flag, label: "Laporan dibuat", tone: "bg-malam text-emas" },
  comment: { icon: MessageSquare, label: "Catatan", tone: "bg-krem-2 text-malam" },
  assigned: { icon: UserRound, label: "Petugas ditugaskan", tone: "bg-krem-2 text-malam" },
  unassigned: { icon: UserRound, label: "Penugasan dicabut", tone: "bg-krem-2 text-malam" },
  status_changed: { icon: CircleCheck, label: "Status diubah", tone: "bg-kelapa text-white" },
} as const;

const STATUS_WORD = { submitted: "menunggu", accepted: "diterima", rejected: "ditolak" } as const;

function Timeline({ events }: { events: ReportDetail["events"] }) {
  return (
    <ol className="relative space-y-6 before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-0.5 before:bg-malam/10">
      {events.map((e) => {
        const meta = EVENT[e.type];
        const rejected = e.toStatus === "rejected";
        const Icon = e.type === "status_changed" && rejected ? CircleX : meta.icon;
        const label =
          e.type === "status_changed" && e.toStatus
            ? `Laporan ${STATUS_WORD[e.toStatus]}`
            : meta.label;
        return (
          <li key={e.id} className="relative flex gap-4">
            <span
              className={cn(
                "relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full ring-4 ring-white",
                rejected ? "bg-ondel text-white" : meta.tone,
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-sm font-bold text-malam">{label}</p>
              <p className="text-xs text-tinta/50">
                {e.actorName ?? "Sistem"} · {dateTime(e.createdAt)}
              </p>
              {e.body && (
                <p className="mt-2 rounded-2xl rounded-tl-sm bg-krem px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-tinta/85">
                  {e.body}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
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
      const err = e as { message?: string; data?: { issues?: { message: string }[] } };
      setError(err.data?.issues?.[0]?.message ?? err.message ?? "Gagal menyimpan keputusan.");
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-malam text-white">
      <div className="p-6">
        <p className="text-xs font-bold tracking-[0.25em] text-emas uppercase">Tinjauan</p>
        {report.reviewer && (
          <p className="mt-3 text-sm text-white/75">
            {report.status === "accepted"
              ? "Diterima"
              : report.status === "rejected"
                ? "Ditolak"
                : "Ditinjau"}{" "}
            oleh <b className="text-white">{report.reviewer.name}</b>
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
