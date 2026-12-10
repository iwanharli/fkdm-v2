"use client";

import { Copy, Home, RotateCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { reportBoundaryError } from "@/components/sentry-browser";
import { cn } from "@/lib/utils";

/**
 * Shown by an error boundary when a page breaks unexpectedly: what happened in plain words,
 * try again, a way home, and the error id to pass to the system admin.
 */
export function CrashPanel({
  error,
  retry,
  home,
  className,
}: {
  error: unknown;
  retry: () => void;
  home: { href: string; label: string };
  className?: string;
}) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    console.error(error);
    reportBoundaryError(error);
  }, [error]);

  return (
    <div
      role="alert"
      className={cn(
        "mx-auto flex max-w-xl flex-col items-center rounded-3xl bg-white px-6 py-12 text-center shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07] sm:px-10",
        className,
      )}
    >
      <span className="flex size-16 items-center justify-center rounded-2xl bg-ondel/10 text-ondel">
        <TriangleAlert className="size-8" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-malam">
        Halaman ini mengalami kendala
      </h1>
      <p className="mt-2 leading-relaxed text-tinta/65">
        Terjadi kesalahan yang tidak terduga saat menampilkan halaman. Data Anda tetap aman. Coba
        muat ulang; bila masih terjadi, laporkan kode di bawah ke admin sistem.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex items-center gap-2 rounded-xl bg-malam px-5 py-2.5 text-sm font-bold text-white transition hover:bg-malam-2"
        >
          <RotateCw className="size-4" aria-hidden="true" /> Coba lagi
        </button>
        <Link
          href={home.href}
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-malam ring-1 ring-malam/15 transition hover:bg-malam/5"
        >
          <Home className="size-4" aria-hidden="true" /> {home.label}
        </Link>
      </div>
      {digest && (
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(digest).catch(() => {});
            setCopied(true);
          }}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-krem/70 px-3 py-1.5 font-mono text-xs text-tinta/60 hover:text-malam"
          title="Salin kode galat"
        >
          Kode galat: {digest} <Copy className="size-3.5" aria-hidden="true" />
          {copied && <span className="font-sans font-semibold text-[#1d6b4c]">tersalin</span>}
        </button>
      )}
    </div>
  );
}
