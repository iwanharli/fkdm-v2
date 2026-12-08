"use client";

import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSearch,
  MapPin,
  TriangleAlert,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { API_URL } from "@/lib/auth";
import { cn } from "@/lib/utils";

/**
 * Full-screen viewer shell. Rendered into <body>, so cards with transforms (the "appear"
 * animation) cannot trap it; Esc or a click on the backdrop closes it, and the page behind
 * stops scrolling while it is open.
 */
export function Lightbox({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex flex-col bg-malam/92 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && onClose()}
          role="dialog"
          aria-modal="true"
          aria-label={label}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-10 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20"
            aria-label="Tutup"
          >
            <X className="size-5" />
          </button>
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

type Photo = {
  id: string;
  name: string;
  url: string;
  /** Admins: the untouched upload. */
  originalUrl?: string;
  /** Officers: what the EXIF says (see photoFacts in parts.tsx). */
  facts?: { line: string; warnings: string[] };
};

/** Photos one at a time, with previous/next (buttons and arrow keys) and a thumbnail strip. */
type ExifGroup = { title: string; rows: { tag: string; label: string; value: string }[] };

/** Every EXIF tag of the original photo (admins), fetched when the panel opens. */
function ExifPanel({ id }: { id: string }) {
  const [groups, setGroups] = useState<ExifGroup[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setGroups(null);
    setFailed(false);
    let live = true;
    fetch(`${API_URL}/files/${id}/exif`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((d: { groups: ExifGroup[] }) => live && setGroups(d.groups))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id]);
  const gps = groups?.find((g) => g.title === "Lokasi GPS")?.rows;
  const lat = gps?.find((r) => r.tag === "GPSLatitude")?.value.replace(",", ".");
  const lng = gps?.find((r) => r.tag === "GPSLongitude")?.value.replace(",", ".");

  return (
    <aside className="scroll-quiet-dark absolute top-16 right-4 bottom-4 z-10 w-[min(24rem,calc(100%-2rem))] overflow-y-auto rounded-2xl bg-[#0b1736]/95 p-5 text-sm text-white shadow-2xl ring-1 ring-white/10 backdrop-blur">
      <p className="font-bold text-emas">Detail EXIF</p>
      <p className="mt-0.5 text-xs text-white/60">
        Dibaca dari file asli. Waktu sesuai jam perangkat.
      </p>
      {failed ? (
        <p className="mt-4 text-white/70">EXIF tidak dapat dibaca.</p>
      ) : !groups ? (
        <p className="mt-4 text-white/70">Memuat…</p>
      ) : !groups.length ? (
        <p className="mt-4 text-white/70">
          Foto ini tidak punya data EXIF (biasanya tangkapan layar atau foto yang diteruskan lewat
          aplikasi chat).
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="mt-5">
            <h3 className="text-xs font-bold tracking-wide text-white/55 uppercase">{g.title}</h3>
            <dl className="mt-2 divide-y divide-white/[0.06]">
              {g.rows.map((r) => (
                <div key={r.tag} className="flex gap-3 py-1.5">
                  <dt className="w-40 shrink-0 break-words text-white/60" title={r.tag}>
                    {r.label}
                  </dt>
                  <dd className="min-w-0 font-medium break-words">{r.value}</dd>
                </div>
              ))}
            </dl>
            {g.title === "Lokasi GPS" && lat && lng && (
              <a
                href={`https://www.google.com/maps?q=${lat},${lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-emas hover:underline"
              >
                <MapPin className="size-3.5" aria-hidden="true" /> Buka di Google Maps
              </a>
            )}
          </section>
        ))
      )}
    </aside>
  );
}

export function PhotoViewer({
  photos,
  index,
  onIndex,
  onClose,
}: {
  photos: Photo[];
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const n = photos.length;
  const current = index === null ? null : photos[index];
  const [exifOpen, setExifOpen] = useState(false);
  useEffect(() => {
    if (index === null || n < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndex((index + 1) % n);
      if (e.key === "ArrowLeft") onIndex((index - 1 + n) % n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, n, onIndex]);

  return (
    <Lightbox open={!!current} onClose={onClose} label={current?.name ?? "Foto"}>
      {current && index !== null && (
        <>
          <div className="pointer-events-none absolute top-5 left-5 flex items-center gap-3 text-sm text-white/80">
            <span className="rounded-full bg-white/10 px-3 py-1 font-semibold">
              {index + 1} / {n}
            </span>
            <span className="max-w-[50vw] truncate">{current.name}</span>
          </div>
          <div className="absolute top-4 right-16 flex gap-2">
            {current.originalUrl && (
              <button
                type="button"
                onClick={() => setExifOpen((v) => !v)}
                aria-pressed={exifOpen}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition",
                  exifOpen ? "bg-white text-[#0b1736]" : "bg-white/10 text-white hover:bg-white/20",
                )}
              >
                <FileSearch className="size-4" aria-hidden="true" /> Detail EXIF
              </button>
            )}
            {current.originalUrl && (
              <a
                href={API_URL + current.originalUrl}
                className="inline-flex items-center gap-1.5 rounded-full bg-emas px-3.5 py-2 text-sm font-bold text-malam transition hover:bg-emas-2"
                title="File asli tanpa watermark, dengan EXIF (tercatat di audit log)"
              >
                <Download className="size-4" aria-hidden="true" /> Unduh asli
              </a>
            )}
            <a
              href={API_URL + current.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <ExternalLink className="size-4" aria-hidden="true" /> Tab baru
            </a>
          </div>
          <div
            className={cn(
              "pointer-events-none flex min-h-0 flex-1 items-center justify-center px-4 pt-16 pb-4 sm:px-20",
              exifOpen && current.originalUrl && "sm:pr-[27rem]",
            )}
          >
            {/* biome-ignore lint/performance/noImgElement: authenticated API file, not a static asset */}
            <motion.img
              key={current.id}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              src={API_URL + current.url}
              alt={current.name}
              className="pointer-events-auto max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
            />
          </div>
          {exifOpen && current.originalUrl && <ExifPanel id={current.id} />}
          {current.facts && (
            <div className="mx-auto flex max-w-3xl shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-4 pb-3 text-sm text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <Camera className="size-4 text-emas" aria-hidden="true" /> {current.facts.line}
              </span>
              {current.facts.warnings.map((w) => (
                <span
                  key={w}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emas/15 px-2.5 py-1 font-semibold text-emas ring-1 ring-emas/30"
                >
                  <TriangleAlert className="size-3.5" aria-hidden="true" /> {w}
                </span>
              ))}
            </div>
          )}
          {n > 1 && (
            <>
              <button
                type="button"
                className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20"
                aria-label="Sebelumnya"
                onClick={() => onIndex((index - 1 + n) % n)}
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20"
                aria-label="Berikutnya"
                onClick={() => onIndex((index + 1) % n)}
              >
                <ChevronRight className="size-6" />
              </button>
              <div className="flex shrink-0 justify-center gap-2 overflow-x-auto px-4 pb-5">
                {photos.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onIndex(i)}
                    aria-label={`Foto ${i + 1}`}
                    aria-current={i === index}
                    className={cn(
                      "size-16 shrink-0 overflow-hidden rounded-xl ring-2 transition",
                      i === index ? "ring-emas" : "opacity-60 ring-transparent hover:opacity-100",
                    )}
                  >
                    {/* biome-ignore lint/performance/noImgElement: authenticated API file */}
                    <img src={API_URL + p.url} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </Lightbox>
  );
}
