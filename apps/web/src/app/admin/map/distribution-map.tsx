"use client";

import type { RegionShape } from "@fkdm/shared";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  ChevronRight,
  ExternalLink,
  Landmark,
  Paperclip,
  Siren,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { AttachmentImage } from "@/components/report/parts";
import { STATUS_FILTERS, StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { dateTime, nf, shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

const MapCanvas = dynamic(() => import("./map-canvas"), { ssr: false });

const JAKARTA = { code: "31", name: "DKI Jakarta" };
type Crumb = { code: string; name: string; shape?: RegionShape };

const FILTER_CLASS = "w-auto bg-white py-2 pl-3 shadow-lg";

/** Parent code of a region: Jakarta for a city, the city for a district, the district for a village. */
const parentOf = (code: string) =>
  code.length === 5 ? "31" : code.slice(0, code.length === 8 ? 5 : 8);

export function DistributionMap() {
  // Region and period are the global top-bar filters: drilling into the map changes them, and
  // choosing a region in the top bar drills the map.
  const filters = useGlobalFilters();
  const region = filters.shownRegion;
  const levels = [5, 8, 13].filter((l) => region.length >= l).map((l) => region.slice(0, l));
  const ancestorShapes = useQueries({
    queries: levels.map((code) => ({
      ...orpc.regions.shapes.queryOptions({ input: { parentCode: parentOf(code) } }),
      staleTime: Number.POSITIVE_INFINITY,
    })),
  });
  // Breadcrumb: DKI Jakarta › Kota › Kecamatan › Kelurahan (as in v1).
  const trail: Crumb[] = [
    JAKARTA,
    ...levels.map((code, i) => {
      const shape = ancestorShapes[i]?.data?.find((s) => s.code === code);
      return { code, name: shape?.name ?? code, shape };
    }),
  ];
  const [status, setStatus] = useState("");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [openCode, setOpenCode] = useState<string | null>(null);

  const current = trail[trail.length - 1] ?? JAKARTA;
  // A village has no children: keep showing its district's villages and highlight it.
  const isVillage = current.code.split(".").length === 4;
  const shapesParent = isVillage ? (trail[trail.length - 2]?.code ?? "31") : current.code;

  const shapes = useQuery({
    ...orpc.regions.shapes.queryOptions({ input: { parentCode: shapesParent } }),
    staleTime: Number.POSITIVE_INFINITY,
    placeholderData: keepPreviousData,
  });
  const points = useQuery({
    ...orpc.admin.mapPoints.queryOptions({
      input: {
        days: filters.query.days,
        from: filters.query.from,
        to: filters.query.to,
        status: (status || undefined) as "submitted" | "accepted" | "rejected" | undefined,
        urgency: urgentOnly ? "high" : undefined,
        regionCode: current.code === "31" ? undefined : current.code,
      },
    }),
    placeholderData: keepPreviousData,
  });

  const counts = useMemo(() => {
    const list = points.data ?? [];
    return { total: list.length, urgent: list.filter((p) => p.urgency === "high").length };
  }, [points.data]);

  function onRegionClick(shape: RegionShape) {
    setOpenCode(null);
    filters.setRegion(shape.code);
  }

  const loading = !shapes.data || !points.data;

  return (
    <>
      <PageHeader
        title="Peta sebaran"
        subtitle={`${nf.format(counts.total)} laporan di peta${counts.urgent ? `, ${nf.format(counts.urgent)} mendesak` : ""}`}
        actions={<GlobalFilters />}
      />
      {/* Full-bleed below the top bar: cancel the admin page padding. */}
      <div className="relative -mx-4 -my-6 h-[calc(100dvh-4rem)] overflow-hidden sm:-mx-8 lg:-mx-10 lg:h-[calc(100dvh-var(--topbar-h))]">
        <MapCanvas
          shapes={shapes.data ?? []}
          selectedCode={isVillage ? current.code : null}
          points={points.data ?? []}
          activeCode={openCode}
          fitTo={current.shape ?? null}
          onRegionClick={onRegionClick}
          onPointClick={setOpenCode}
        />

        {/* Title and breadcrumb */}
        <div className="pointer-events-none absolute top-4 left-14 z-10 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-2">
          <nav
            aria-label="Wilayah"
            className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-full bg-white/95 px-2 py-1 shadow-lg backdrop-blur"
          >
            {trail.map((c, i) => {
              const last = i === trail.length - 1;
              const Icon = i === 0 ? Landmark : Building2;
              return (
                <span key={c.code} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-3.5 text-tinta/35" aria-hidden="true" />}
                  <button
                    type="button"
                    disabled={last}
                    onClick={() => {
                      setOpenCode(null);
                      filters.setRegion(i === 0 ? "" : c.code);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold transition",
                      last ? "bg-malam text-white" : "text-malam hover:bg-malam/5",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" /> {shortRegion(c.name)}
                  </button>
                </span>
              );
            })}
          </nav>
        </div>

        {/* Filters */}
        <div className="absolute top-16 left-14 z-10 flex flex-wrap gap-2 sm:top-4 sm:right-4 sm:left-auto">
          <Select
            aria-label="Status"
            className={FILTER_CLASS}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.value ? s.label : "Semua status"}
              </option>
            ))}
          </Select>
          <button
            type="button"
            aria-pressed={urgentOnly}
            onClick={() => setUrgentOnly((u) => !u)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold shadow-lg ring-1 transition",
              urgentOnly ? "bg-ondel text-white ring-ondel" : "bg-white text-malam ring-malam/15",
            )}
          >
            <Siren className="size-4" aria-hidden="true" /> Mendesak
          </button>
        </div>

        {/* Summary and legend */}
        <div className="absolute bottom-6 left-4 z-10 rounded-2xl bg-white/95 p-4 shadow-xl ring-1 ring-malam/10 backdrop-blur sm:w-64">
          <p className="text-xs font-bold tracking-wide text-tinta/50 uppercase">Di peta</p>
          <p className="mt-1 text-2xl font-extrabold text-malam tabular-nums">
            {nf.format(counts.total)}{" "}
            <span className="text-sm font-semibold text-tinta/55">laporan</span>
          </p>
          {counts.urgent > 0 && (
            <p className="text-sm font-semibold text-ondel-2">
              {nf.format(counts.urgent)} mendesak
            </p>
          )}
          <ul className="mt-3 hidden space-y-1.5 border-t border-malam/10 pt-3 text-xs text-tinta/70 sm:block">
            <li className="flex items-center gap-2">
              <span className="flex size-5 items-center justify-center rounded-full border-2 border-white bg-[#2563eb] text-[9px] font-bold text-white shadow">
                n
              </span>
              Kelompok laporan, klik untuk memperbesar
            </li>
            <li className="flex items-center gap-2">
              <span className="flex size-5 items-center justify-center rounded-full border-2 border-white bg-[#dc2626] text-[9px] text-white shadow">
                ⚠
              </span>
              Ada laporan mendesak
            </li>
            <li className="flex items-center gap-2">
              <span className="size-5 rounded-full border-[3px] border-white bg-[#16a34a] shadow" />
              Laporan, warna menurut bidang
            </li>
          </ul>
          <p className="mt-3 hidden text-[11px] leading-relaxed text-tinta/45 sm:block">
            Klik wilayah untuk menelusuri kota → kecamatan → kelurahan.
          </p>
        </div>

        <AnimatePresence>
          {loading && (
            <motion.div
              className="absolute inset-0 z-20 flex items-center justify-center bg-krem/60 backdrop-blur-sm"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-3 font-semibold text-malam shadow-xl">
                <Spinner /> Memuat Peta Sebaran…
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {openCode && <IssuePanel code={openCode} onClose={() => setOpenCode(null)} />}
        </AnimatePresence>
      </div>
    </>
  );
}

/** Slide-in report summary, like the v1 map panel. */
function IssuePanel({ code, onClose }: { code: string; onClose: () => void }) {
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
            <span className="inline-block max-w-full truncate rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold">
              {r.categoryPath[r.categoryPath.length - 1]?.name}
            </span>
          ) : null}
          <p className="mt-2 text-lg leading-snug font-extrabold">{r?.title ?? "Memuat…"}</p>
          <p className="mt-1 font-mono text-xs text-white/55">#{code}</p>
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
            <dt className="text-tinta/50">Waktu</dt>
            <dd className="font-semibold text-malam">{dateTime(r.occurredAt)}</dd>
            <dt className="text-tinta/50">Pelapor</dt>
            <dd className="font-semibold text-malam">
              {r.reporter.name}
              {r.reporter.phone && (
                <span className="font-normal text-tinta/55"> ({r.reporter.phone})</span>
              )}
            </dd>
            <dt className="text-tinta/50">Wilayah</dt>
            <dd className="text-malam">
              {r.regionPath.map((g) => shortRegion(g.name)).join(" › ")}
            </dd>
            <dt className="text-tinta/50">Lokasi</dt>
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
            <p className="text-xs font-bold text-tinta/50">Uraian</p>
            <p className="mt-1 line-clamp-6 leading-relaxed whitespace-pre-wrap text-tinta/85">
              {r.description}
            </p>
          </div>
          {r.suggestedAction && (
            <div>
              <p className="text-xs font-bold text-tinta/50">Usulan penanganan</p>
              <p className="mt-1 text-tinta/85">{r.suggestedAction}</p>
            </div>
          )}
          {r.stakeholder && (
            <div>
              <p className="text-xs font-bold text-tinta/50">Pihak terkait</p>
              <p className="mt-1 text-tinta/85">{r.stakeholder}</p>
            </div>
          )}
          {r.attachments.length > 0 && (
            <div>
              <p className="flex items-center gap-1 text-xs font-bold text-tinta/50">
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
