"use client";

import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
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
          <div className="pointer-events-none flex min-h-0 flex-1 items-center justify-center px-4 pt-16 pb-4 sm:px-20">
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
