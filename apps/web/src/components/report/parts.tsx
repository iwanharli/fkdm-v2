"use client";

import { distanceMeters, photoWarnings, type ReportDetail } from "@fkdm/shared";
import {
  Camera,
  CircleCheck,
  CircleX,
  ExternalLink,
  FileText,
  Flag,
  ImageOff,
  MapPin,
  Maximize2,
  MessageSquare,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
// Report detail building blocks shared by the staff and volunteer pages.
import { Avatar } from "@/components/account/avatar";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/form";
import { API_URL } from "@/lib/auth";
import { dateTime, fileSize, shortRegion } from "@/lib/format";
import { Lightbox, PhotoViewer } from "./lightbox";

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
          "flex flex-col items-center justify-center gap-1 bg-krem px-2 text-center text-tinta/70",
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
export function LocationCard({ report: r }: { report: ReportDetail }) {
  const [mapOpen, setMapOpen] = useState(false);
  return (
    <>
      <Card title="Lokasi kejadian" icon={MapPin} flush>
        {r.location ? (
          <div className="relative h-64 overflow-hidden">
            <ReportMap incident={r.location} reporter={r.reporterLocation} />
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-malam shadow-md ring-1 ring-malam/10 transition hover:bg-krem"
            >
              <Maximize2 className="size-3.5" aria-hidden="true" /> Perbesar
            </button>
          </div>
        ) : (
          <p className="px-6 pt-5 text-sm text-tinta/70">
            Laporan v1 ini tidak memiliki titik GPS.
          </p>
        )}
        <div className="space-y-3 p-6 pt-4 text-sm">
          <p className="flex gap-2 text-malam">
            <MapPin className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
            <span>
              <b>{r.locationText}</b>
              <br />
              <span className="text-tinta/70">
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
      {r.location && (
        <Lightbox open={mapOpen} onClose={() => setMapOpen(false)} label="Peta lokasi kejadian">
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 pt-16 sm:p-8 sm:pt-16">
            <p className="pointer-events-none absolute top-5 left-5 max-w-[70vw] truncate text-sm font-semibold text-white/85">
              {r.locationText}
            </p>
            <div className="min-h-0 flex-1 overflow-hidden rounded-2xl shadow-2xl">
              <ReportMap incident={r.location} reporter={r.reporterLocation} />
            </div>
          </div>
        </Lightbox>
      )}
    </>
  );
}

export function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-tinta/70">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-tinta/85">{value}</dd>
    </div>
  );
}

type Attachment = ReportDetail["attachments"][number];
type ReportWhereWhen = Pick<ReportDetail, "location" | "occurredAt" | "createdAt">;

const metres = (m: number) =>
  m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;

/**
 * What the photo's EXIF says, for officers: one line (when, phone, how far from the incident)
 * and warnings. Undefined for pelapor, who do not get EXIF.
 */
export function photoFacts(a: Attachment, report: ReportWhereWhen) {
  if (a.exif === undefined) return undefined;
  if (a.exif === null) return { line: "Tanpa data EXIF", warnings: [] };
  const { takenAt, camera, location } = a.exif;
  const parts = [
    takenAt && `Diambil ${dateTime(takenAt)}`,
    camera,
    location &&
      report.location &&
      `${metres(distanceMeters(location, report.location))} dari titik kejadian`,
  ].filter(Boolean);
  return {
    line: parts.join(" · ") || "EXIF tanpa waktu/lokasi",
    warnings: photoWarnings(a.exif, report),
  };
}

export function Attachments({
  items,
  featured = false,
  report,
}: {
  items: ReportDetail["attachments"];
  /** Gallery style: the first photo shown large (pelapor report page). */
  featured?: boolean;
  /** The report, to compare each photo's EXIF with (officers' page). */
  report?: ReportWhereWhen;
}) {
  const facts = (a: Attachment) => (report ? photoFacts(a, report) : undefined);
  const images = items
    .filter((a) => a.mimeType.startsWith("image/"))
    .map((a) => ({ ...a, facts: facts(a) }));
  const [open, setOpen] = useState<number | null>(null);

  if (!items.length) return <p className="text-sm text-tinta/70">Tidak ada lampiran.</p>;

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
        {items.map((a) => {
          const url = API_URL + a.url;
          const imageIndex = images.findIndex((i) => i.id === a.id);
          const info = images[imageIndex]?.facts;
          const big = featured && imageIndex === 0 && items.length > 2;
          return (
            <li key={a.id} className={big ? "col-span-2 row-span-2" : undefined}>
              {imageIndex >= 0 ? (
                <button
                  type="button"
                  onClick={() => setOpen(imageIndex)}
                  className="group relative block w-full overflow-hidden rounded-2xl ring-1 ring-malam/10"
                  aria-label={`Lihat ${a.name}`}
                >
                  {!!info?.warnings.length && (
                    <span
                      className="absolute top-2 right-2 z-10 flex size-7 items-center justify-center rounded-full bg-emas text-malam shadow-md"
                      title={info.warnings.join("\n")}
                    >
                      <TriangleAlert className="size-4" aria-hidden="true" />
                      <span className="sr-only">{info.warnings.join(". ")}</span>
                    </span>
                  )}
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
                  <span className="text-xs font-bold text-tinta/70 uppercase">
                    {a.name.split(".").pop()}
                  </span>
                </a>
              )}
              <p className="mt-1.5 truncate text-xs font-semibold text-malam" title={a.name}>
                {a.name}
              </p>
              <p className="text-xs text-tinta/70">{fileSize(a.sizeBytes)}</p>
              {info && (
                <p
                  className={cn(
                    "mt-0.5 flex items-start gap-1 text-xs",
                    info.warnings.length ? "font-semibold text-[#8a5a00]" : "text-tinta/70",
                  )}
                >
                  <Camera className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                  <span className="line-clamp-2">{info.warnings[0] ?? info.line}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <PhotoViewer photos={images} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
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
    <ol className="relative space-y-7 before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-0.5 before:bg-malam/10">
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
            <div className="min-w-0 flex-1 pt-1.5">
              <p className="text-sm leading-tight font-bold text-malam">{label}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                {e.actorName && (
                  <Avatar
                    name={e.actorName}
                    image={e.actorImage}
                    userRole={e.actorRole ?? undefined}
                    ring={1.5}
                    className="size-6 text-[9px]"
                  />
                )}
                <span className="font-semibold text-tinta/85">{e.actorName ?? "Sistem"}</span>
                <span aria-hidden="true" className="size-1 rounded-full bg-tinta/30" />
                <time className="text-tinta/60" dateTime={e.createdAt.toISOString()}>
                  {dateTime(e.createdAt)}
                </time>
              </div>
              {e.body && (
                <p className="mt-3 rounded-2xl rounded-tl-sm bg-krem px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-tinta/85">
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
