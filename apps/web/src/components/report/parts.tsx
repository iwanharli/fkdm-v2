"use client";

// Report detail building blocks shared by the staff and volunteer pages.
import type { ReportDetail } from "@fkdm/shared";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  ExternalLink,
  FileText,
  Flag,
  ImageOff,
  MapPin,
  MessageSquare,
  TriangleAlert,
  UserRound,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/form";
import { API_URL } from "@/lib/auth";
import { dateTime, fileSize, shortRegion } from "@/lib/format";

// Notes for v1 report points that could not be verified when they were filed.
const LOCATION_NOTE: Record<NonNullable<ReportDetail["locationQuality"]>, string> = {
  approximate:
    "Titik perkiraan: laporan v1 ini tidak memiliki GPS yang valid, sehingga ditampilkan di titik tengah kelurahan.",
  near_border:
    "Titik GPS laporan v1 ini sedikit di luar batas kelurahan (kurang dari 500 m), kemungkinan karena akurasi GPS.",
  outside_region:
    "Titik GPS laporan v1 ini berada di luar kelurahan yang tercatat. Periksa lokasi sebelum menindaklanjuti.",
};

import { cn } from "@/lib/utils";
import { STATUS_LABEL } from "./status-badge";

const ReportMap = dynamic(() => import("@/components/map/report-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-malam/60">
      <Spinner />
    </div>
  ),
});

/**
 * Thumbnail of an attachment served by the API. Files of reports migrated from v1
 * may not be copied yet; show a placeholder instead of a broken image.
 */
export function AttachmentImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <span
        className={cn(
          "flex flex-col items-center justify-center gap-1 bg-krem px-2 text-center text-tinta/60",
          className,
        )}
      >
        <ImageOff className="size-6" aria-hidden="true" />
        <span className="text-xs leading-tight font-semibold">File belum tersedia</span>
      </span>
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: authenticated API file, not a static asset
    <img src={src} alt={alt} loading="lazy" className={className} onError={() => setBroken(true)} />
  );
}

/** Map, address, region path and distance to the reporter. */
export function LocationCard({
  report: r,
  tone = "plain",
}: {
  report: ReportDetail;
  /** "navy" for the staff panel's card style. */
  tone?: "plain" | "navy";
}) {
  return (
    <Card title={tone === "navy" ? "Lokasi kejadian" : "Lokasi"} icon={MapPin} tone={tone} flush>
      {r.location ? (
        <div className="h-64 overflow-hidden">
          <ReportMap incident={r.location} reporter={r.reporterLocation} />
        </div>
      ) : (
        <p className={cn("px-6 text-sm text-tinta/60", tone === "navy" && "pt-5")}>
          Laporan v1 ini tidak memiliki titik GPS.
        </p>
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
        {r.locationQuality && (
          <p className="flex gap-2 rounded-xl bg-emas/15 px-3 py-2 text-malam">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
            <span>{LOCATION_NOTE[r.locationQuality]}</span>
          </p>
        )}
        {r.distanceM !== null && (
          <p className="rounded-xl bg-krem px-3 py-2 text-tinta/70">
            Titik kejadian <b className="text-malam">{Math.round(r.distanceM)} m</b> dari posisi
            pelapor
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
  );
}

export function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-tinta/60">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-tinta/85">{value}</dd>
    </div>
  );
}

export function Attachments({
  items,
  featured = false,
}: {
  items: ReportDetail["attachments"];
  /** Gallery style: the first photo shown large (pelapor report page). */
  featured?: boolean;
}) {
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

  if (!items.length) return <p className="text-sm text-tinta/60">Tidak ada lampiran.</p>;
  const current = open === null ? null : images[open];

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        {items.map((a) => {
          const url = API_URL + a.url;
          const imageIndex = images.indexOf(a);
          const big = featured && imageIndex === 0 && items.length > 2;
          return (
            <li key={a.id} className={big ? "col-span-2 row-span-2" : undefined}>
              {imageIndex >= 0 ? (
                <button
                  type="button"
                  onClick={() => setOpen(imageIndex)}
                  className="group block w-full overflow-hidden rounded-2xl ring-1 ring-malam/10"
                  aria-label={`Lihat ${a.name}`}
                >
                  <AttachmentImage
                    src={url}
                    alt={a.name}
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
                  <span className="text-xs font-bold text-tinta/60 uppercase">
                    {a.name.split(".").pop()}
                  </span>
                </a>
              )}
              <p className="mt-1.5 truncate text-xs font-semibold text-malam" title={a.name}>
                {a.name}
              </p>
              <p className="text-xs text-tinta/60">{fileSize(a.sizeBytes)}</p>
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
  comment: { icon: MessageSquare, label: "Komentar", tone: "bg-krem-2 text-malam" },
  assigned: { icon: UserRound, label: "Pelapor ditandai", tone: "bg-krem-2 text-malam" },
  unassigned: { icon: UserRound, label: "Tanda pelapor dilepas", tone: "bg-krem-2 text-malam" },
  status_changed: { icon: CircleCheck, label: "Status diubah", tone: "bg-kelapa text-white" },
} as const;

export function Timeline({ events }: { events: ReportDetail["events"] }) {
  return (
    <ol className="relative space-y-6 before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-0.5 before:bg-malam/10">
      {events.map((e) => {
        const meta = EVENT[e.type];
        const rejected = e.toStatus === "rejected";
        const Icon = e.type === "status_changed" && rejected ? CircleX : meta.icon;
        const label =
          e.type === "status_changed" && e.toStatus
            ? `Laporan ${STATUS_LABEL[e.toStatus].toLowerCase()}`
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
              <p className="text-xs text-tinta/60">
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
