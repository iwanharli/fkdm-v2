"use client";

import type { ReportListItem } from "@fkdm/shared";
import { Camera, MapPin, MessageSquare, Paperclip, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FALLBACK_COLOR, iconForField } from "@/components/report/category-icon";
import { SensitiveBadge, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { API_URL } from "@/lib/auth";
import { ago, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A report as a card: cover photo (or the category's colour and icon), status, category, title,
 * a preview of the description, the review progress, and where/when/how much discussion.
 */
export function ReportCard({ r, showReporter }: { r: ReportListItem; showReporter: boolean }) {
  const color = r.categoryColor ?? FALLBACK_COLOR;
  const Icon = iconForField(r.categoryField);
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = r.coverId && !photoFailed ? `${API_URL}/files/${r.coverId}` : null;
  const place = [r.regionName, r.districtName].filter(Boolean).map((n) => shortRegion(n as string));

  return (
    <Link
      href={`/reports/${r.code}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(11,23,54,0.55)] hover:ring-malam/20"
    >
      {/* Cover */}
      <div className="relative aspect-[16/8] overflow-hidden">
        {photo ? (
          // biome-ignore lint/performance/noImgElement: private, cookie-authenticated file from the API
          <img
            src={photo}
            alt=""
            loading="lazy"
            onError={() => setPhotoFailed(true)}
            className="size-full object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div
            className="flex size-full items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${color}26, ${color}0d)` }}
          >
            <Icon className="size-14 opacity-70" style={{ color }} aria-hidden="true" />
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-malam/45 to-transparent p-3">
          {/* Solid white behind the badge so it reads on any photo. */}
          <span className="rounded-full bg-white p-0.5 shadow-sm">
            <StatusBadge status={r.status} />
          </span>
          {r.urgency === "high" && <UrgentBadge />}
          {r.sensitive && <SensitiveBadge />}
        </div>
        {r.attachments > 0 && (
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-malam/70 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur">
            <Camera className="size-3.5" aria-hidden="true" /> {r.attachments}
          </span>
        )}
        {/* Category colour as a thin line under the cover. */}
        <span className="absolute inset-x-0 bottom-0 h-1" style={{ background: color }} />
      </div>

      <div className="flex flex-1 flex-col p-5">
        {r.categoryName && (
          <span
            className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
            style={{ background: `${color}14`, color }}
          >
            <Icon className="size-3.5" aria-hidden="true" /> {r.categoryName}
          </span>
        )}
        <h3 className="mt-2.5 line-clamp-2 text-[1.05rem] leading-snug font-extrabold text-malam group-hover:text-ondel">
          {r.title}
        </h3>
        {r.excerpt && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-tinta/65">{r.excerpt}</p>
        )}

        <Progress status={r.status} />

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-malam/[0.06] pt-3 text-xs text-tinta/70">
          {place.length > 0 && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="size-3.5 shrink-0 text-ondel" aria-hidden="true" />
              <span className="truncate">{place.join(", ")}</span>
            </span>
          )}
          <span>{ago(r.createdAt)}</span>
          {r.comments > 0 && (
            <span className="inline-flex items-center gap-1" title="Komentar">
              <MessageSquare className="size-3.5" aria-hidden="true" /> {r.comments}
            </span>
          )}
          {r.attachments > 0 && !photo && (
            <span className="inline-flex items-center gap-1" title="Lampiran">
              <Paperclip className="size-3.5" aria-hidden="true" /> {r.attachments}
            </span>
          )}
          <span className="ml-auto font-mono text-tinta/65">{r.code}</span>
        </div>
        {showReporter && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-tinta/65">
            <UserRound className="size-3.5" aria-hidden="true" /> {r.reporterName}
          </p>
        )}
      </div>
    </Link>
  );
}

/** Masuk → Ditinjau → Keputusan, filled up to where the report is. */
function Progress({ status }: { status: ReportListItem["status"] }) {
  const decided = status !== "submitted";
  const steps = [
    { label: "Masuk", done: true },
    { label: "Ditinjau", done: true, current: !decided },
    {
      label: status === "rejected" ? "Ditolak" : status === "accepted" ? "Diterima" : "Keputusan",
      done: decided,
    },
  ];
  const tone = status === "rejected" ? "bg-ondel" : status === "accepted" ? "bg-kelapa" : "bg-emas";
  return (
    <ol className="mt-4 mb-4 grid grid-cols-3 gap-1.5" aria-label="Tahap laporan">
      {steps.map((s) => (
        <li key={s.label} className="min-w-0">
          <span
            className={cn(
              "block h-1.5 rounded-full",
              s.done ? tone : "bg-malam/10",
              s.current && "animate-pulse",
            )}
          />
          <span
            className={cn(
              "mt-1 block truncate text-xs",
              s.done ? "font-semibold text-malam" : "text-tinta/65",
            )}
          >
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
