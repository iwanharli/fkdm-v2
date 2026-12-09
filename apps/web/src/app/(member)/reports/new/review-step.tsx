"use client";

import { EyeOff, FileText, MapPin, Paperclip, Pencil, Siren, Tags } from "lucide-react";
import dynamic from "next/dynamic";
import { type ReactNode, useEffect, useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Spinner } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import type { ReportForm } from "./form-schema";
import { NearbyWarning } from "./nearby-warning";

const ReportMap = dynamic(() => import("@/components/map/report-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-malam/60">
      <Spinner />
    </div>
  ),
});

/** The whole report on one screen before it is sent, each part with a way back to change it. */
export function ReviewStep({
  categoryLabel,
  files,
  onEdit,
}: {
  categoryLabel: string;
  files: File[];
  onEdit: (step: number) => void;
}) {
  const { control } = useFormContext<ReportForm>();
  const v = useWatch({ control });
  const photos = useMemo(
    () =>
      files.map((f) => ({
        name: f.name,
        url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null,
      })),
    [files],
  );
  useEffect(
    () => () => {
      for (const p of photos) if (p.url) URL.revokeObjectURL(p.url);
    },
    [photos],
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-tinta/70">
        Periksa sekali lagi. Ketuk <b>Ubah</b> pada bagian yang perlu diperbaiki, lalu kirim.
      </p>

      <NearbyWarning
        categoryId={v.categoryId}
        point={
          v.location?.lat != null && v.location.lng != null
            ? { lat: v.location.lat, lng: v.location.lng }
            : null
        }
      />

      <Part icon={Tags} title="Kategori" onEdit={() => onEdit(0)}>
        <p className="font-semibold text-malam">{categoryLabel || "Belum dipilih"}</p>
      </Part>

      <Part icon={FileText} title="Kejadian" onEdit={() => onEdit(1)}>
        <p className="font-bold text-malam">{v.title || "Belum ada judul"}</p>
        <p className="mt-1 line-clamp-4 text-sm leading-relaxed whitespace-pre-wrap text-tinta/80">
          {v.description}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
          {v.occurredAt && (
            <span className="rounded-full bg-malam/[0.06] px-2.5 py-1 font-semibold text-malam">
              {new Date(v.occurredAt).toLocaleString("id-ID", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          )}
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold",
              v.urgency === "high" ? "bg-ondel/10 text-ondel" : "bg-kelapa/10 text-[#1d6b4c]",
            )}
          >
            {v.urgency === "high" && <Siren className="size-3.5" aria-hidden="true" />}
            {v.urgency === "high" ? "Mendesak" : "Biasa"}
          </span>
          {v.sensitive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#efe7ff] px-2.5 py-1 font-bold text-[#6a35c9]">
              <EyeOff className="size-3.5" aria-hidden="true" /> Sensitif
            </span>
          )}
        </div>
      </Part>

      <Part icon={MapPin} title="Lokasi" onEdit={() => onEdit(2)}>
        <p className="font-semibold text-malam">{v.locationText || "Belum diisi"}</p>
        {v.location && (
          <div className="mt-3 h-44 overflow-hidden rounded-xl ring-1 ring-malam/10">
            <ReportMap
              incident={{ lat: v.location.lat ?? 0, lng: v.location.lng ?? 0 }}
              reporter={
                v.reporterLocation?.lat != null && v.reporterLocation.lng != null
                  ? { lat: v.reporterLocation.lat, lng: v.reporterLocation.lng }
                  : null
              }
            />
          </div>
        )}
      </Part>

      <Part icon={Paperclip} title="Lampiran" onEdit={() => onEdit(3)}>
        {photos.length ? (
          <div className="flex flex-wrap gap-2">
            {photos.map((p) =>
              p.url ? (
                // biome-ignore lint/performance/noImgElement: local preview of a picked file
                <img
                  key={p.url}
                  src={p.url}
                  alt={p.name}
                  className="size-20 rounded-xl object-cover ring-1 ring-malam/10"
                />
              ) : (
                <span
                  key={p.name}
                  className="grid size-20 place-items-center rounded-xl bg-krem px-1 text-center text-[11px] font-semibold text-tinta/70 ring-1 ring-malam/10"
                >
                  {p.name}
                </span>
              ),
            )}
          </div>
        ) : (
          <p className="text-sm text-tinta/70">Tanpa lampiran. Foto mempercepat verifikasi.</p>
        )}
        {(v.suggestedAction || v.stakeholder) && (
          <dl className="mt-3 space-y-1 text-sm">
            {v.suggestedAction && (
              <div>
                <dt className="inline font-semibold text-malam">Usulan: </dt>
                <dd className="inline text-tinta/80">{v.suggestedAction}</dd>
              </div>
            )}
            {v.stakeholder && (
              <div>
                <dt className="inline font-semibold text-malam">Pihak terkait: </dt>
                <dd className="inline text-tinta/80">{v.stakeholder}</dd>
              </div>
            )}
          </dl>
        )}
      </Part>
    </div>
  );
}

function Part({
  icon: Icon,
  title,
  onEdit,
  children,
}: {
  icon: typeof Tags;
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-malam/10">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-xs font-bold text-tinta/65">
          <Icon className="size-4 text-ondel" aria-hidden="true" /> {title}
        </h3>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-malam ring-1 ring-malam/15 transition hover:bg-malam/5"
        >
          <Pencil className="size-3" aria-hidden="true" /> Ubah
        </button>
      </div>
      {children}
    </section>
  );
}
