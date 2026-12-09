"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ExternalLink, Paperclip, X } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { AttachmentImage } from "@/components/report/parts";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { dateTime, shortRegion } from "@/lib/format";

/** Slide-in report summary, like the v1 map panel. */
export function IssuePanel({ code, onClose }: { code: string; onClose: () => void }) {
  const report = useQuery(orpc.admin.reports.get.queryOptions({ input: { code } }));
  const r = report.data;
  const images = r?.attachments.filter((a) => a.mimeType.startsWith("image/")) ?? [];

  return (
    <motion.aside
      initial={{ x: "110%" }}
      animate={{ x: 0 }}
      exit={{ x: "110%" }}
      transition={{ type: "spring", stiffness: 340, damping: 34 }}
      className="absolute inset-y-3 right-3 z-30 flex w-[min(24rem,calc(100%-1.5rem))] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-malam/10"
      aria-label="Ringkasan laporan"
    >
      <div className="flex items-start justify-between gap-3 bg-malam p-5 text-white">
        <div className="min-w-0">
          {r?.categoryPath.length ? (
            <span className="inline-block max-w-full truncate rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold">
              {r.categoryPath[r.categoryPath.length - 1]?.name}
            </span>
          ) : null}
          <p className="mt-2 text-lg leading-snug font-extrabold">{r?.title ?? "Memuat…"}</p>
          <p className="mt-1 font-mono text-xs text-white/70">#{code}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-white/10 p-2 hover:bg-white/20"
          aria-label="Tutup panel"
        >
          <X className="size-4" />
        </button>
      </div>

      {!r ? (
        <div className="flex flex-1 items-center justify-center text-malam/60">
          {report.isError ? (
            <ErrorState error={report.error} onRetry={() => report.refetch()} compact />
          ) : (
            <Spinner />
          )}
        </div>
      ) : (
        <div className="scroll-quiet flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={r.status} />
            {r.urgency === "high" && <UrgentBadge />}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
            <dt className="text-tinta/70">Waktu</dt>
            <dd className="font-semibold text-malam">{dateTime(r.occurredAt)}</dd>
            <dt className="text-tinta/70">Pelapor</dt>
            <dd className="font-semibold text-malam">
              {r.reporter.name}
              {r.reporter.phone && (
                <span className="font-normal text-tinta/65"> ({r.reporter.phone})</span>
              )}
            </dd>
            <dt className="text-tinta/70">Wilayah</dt>
            <dd className="text-malam">
              {r.regionPath.map((g) => shortRegion(g.name)).join(" › ")}
            </dd>
            <dt className="text-tinta/70">Lokasi</dt>
            <dd className="text-malam">{r.locationText}</dd>
          </dl>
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
          <div>
            <p className="text-xs font-bold text-tinta/70">Uraian</p>
            <p className="mt-1 line-clamp-6 leading-relaxed whitespace-pre-wrap text-tinta/85">
              {r.description}
            </p>
          </div>
          {r.suggestedAction && (
            <div>
              <p className="text-xs font-bold text-tinta/70">Usulan penanganan</p>
              <p className="mt-1 text-tinta/85">{r.suggestedAction}</p>
            </div>
          )}
          {r.stakeholder && (
            <div>
              <p className="text-xs font-bold text-tinta/70">Pihak terkait</p>
              <p className="mt-1 text-tinta/85">{r.stakeholder}</p>
            </div>
          )}
          {r.attachments.length > 0 && (
            <div>
              <p className="flex items-center gap-1 text-xs font-bold text-tinta/70">
                <Paperclip className="size-3.5" aria-hidden="true" /> Lampiran (
                {r.attachments.length})
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {images.slice(0, 6).map((a) => (
                  <AttachmentImage
                    key={a.id}
                    src={API_URL + a.url}
                    alt={a.name}
                    className="aspect-square w-full rounded-xl object-cover ring-1 ring-malam/10"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="border-t border-malam/10 p-4">
        <Link
          href={`/admin/reports/${code}`}
          className="flex items-center justify-center gap-2 rounded-xl bg-malam py-3 font-bold text-white transition hover:bg-malam-2"
        >
          Lihat detail & tinjau <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </motion.aside>
  );
}
