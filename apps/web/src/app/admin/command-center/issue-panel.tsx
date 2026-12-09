"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, ExternalLink, MapPin, Paperclip, User, X } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { AttachmentImage } from "@/components/report/parts";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { dateTime, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A report's summary in the command center. It takes the right column's place (same slot, same
 * glass), so the map stays clear while it is open.
 */
export function IssuePanel({ code, onClose }: { code: string; onClose: () => void }) {
  const report = useQuery(orpc.admin.reports.get.queryOptions({ input: { code } }));
  const r = report.data;
  const images = r?.attachments.filter((a) => a.mimeType.startsWith("image/")) ?? [];

  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ type: "spring", stiffness: 360, damping: 34 }}
      className="cc-glass cc-solid cc-right absolute top-[68px] right-3 z-30 flex w-[min(24rem,calc(100%-1.5rem))] flex-col overflow-hidden rounded-2xl max-lg:bottom-3"
      aria-label="Ringkasan laporan"
    >
      <header className="cc-glass-head flex items-start gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-tinta/70 uppercase">
            <span className="truncate">
              {r?.categoryPath[r.categoryPath.length - 1]?.name ?? "Laporan"}
            </span>
            <span className="font-mono tracking-normal normal-case">#{code}</span>
          </p>
          <p className="mt-1 line-clamp-2 text-base leading-snug font-extrabold text-malam">
            {r?.title ?? "Memuat…"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid size-7 shrink-0 place-items-center rounded-lg text-tinta/70 ring-1 ring-malam/15 transition hover:bg-malam/5 hover:text-malam"
          aria-label="Tutup ringkasan"
        >
          <X className="size-4" />
        </button>
      </header>

      {!r ? (
        <div className="flex flex-1 items-center justify-center text-malam/60">
          {report.isError ? (
            <ErrorState error={report.error} onRetry={() => report.refetch()} compact />
          ) : (
            <Spinner />
          )}
        </div>
      ) : (
        <div className="cc-scroll scroll-quiet min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={r.status} />
            {r.urgency === "high" && <UrgentBadge />}
          </div>
          <ul className="space-y-1.5 text-malam">
            <li className="flex gap-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-tinta/70" aria-hidden="true" />
              {dateTime(r.occurredAt)}
            </li>
            <li className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-tinta/70" aria-hidden="true" />
              <span>
                {r.regionPath.map((g) => shortRegion(g.name)).join(" › ")}
                {r.locationText && (
                  <span className="block text-xs text-tinta/70">{r.locationText}</span>
                )}
              </span>
            </li>
            <li className="flex gap-2">
              <User className="mt-0.5 size-4 shrink-0 text-tinta/70" aria-hidden="true" />
              <span>
                {r.reporter.name}
                {r.reporter.phone && <span className="text-tinta/70"> · {r.reporter.phone}</span>}
              </span>
            </li>
          </ul>
          <p className="line-clamp-5 leading-relaxed whitespace-pre-wrap text-tinta/85">
            {r.description}
          </p>
          {(r.suggestedAction || r.stakeholder) && (
            <dl className="space-y-1.5 rounded-xl bg-malam/[0.04] p-3 ring-1 ring-malam/[0.07]">
              {r.suggestedAction && (
                <div>
                  <dt className="text-xs font-bold text-tinta/70">Usulan penanganan</dt>
                  <dd className="line-clamp-2 text-tinta/85">{r.suggestedAction}</dd>
                </div>
              )}
              {r.stakeholder && (
                <div>
                  <dt className="text-xs font-bold text-tinta/70">Pihak terkait</dt>
                  <dd className="line-clamp-2 text-tinta/85">{r.stakeholder}</dd>
                </div>
              )}
            </dl>
          )}
          {images.length > 0 && (
            <div>
              <p className="flex items-center gap-1 text-xs font-bold text-tinta/70">
                <Paperclip className="size-3.5" aria-hidden="true" /> Lampiran (
                {r.attachments.length})
              </p>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {images.slice(0, 4).map((a) => (
                  <AttachmentImage
                    key={a.id}
                    src={API_URL + a.url}
                    alt={a.name}
                    className="aspect-square w-full rounded-lg object-cover ring-1 ring-malam/10"
                  />
                ))}
              </div>
            </div>
          )}
          {r.location && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${r.location.lat},${r.location.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-tinta/70 hover:text-malam"
            >
              Buka di Google Maps <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      <div className="border-t border-malam/[0.08] p-3">
        <Link
          href={`/admin/reports/${code}`}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-xl bg-malam text-sm font-bold text-white transition hover:bg-malam-2",
          )}
        >
          Lihat detail &amp; tinjau <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </motion.aside>
  );
}
