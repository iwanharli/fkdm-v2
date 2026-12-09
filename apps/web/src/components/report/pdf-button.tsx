"use client";

import { FileDown, Image, ImageOff } from "lucide-react";
import { useState } from "react";
import { Spinner } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { Toast, useToast } from "@/components/ui/toast";
import { downloadFromApi } from "@/lib/download";
import { cn } from "@/lib/utils";

/** "Unduh PDF" for one report, with or without its photos. */
export function ReportPdfButton({ code, className }: { code: string; className: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function get(photos: boolean) {
    setBusy(true);
    setError(null);
    try {
      await downloadFromApi(
        `/exports/reports/${encodeURIComponent(code)}.pdf${photos ? "" : "?photos=0"}`,
      );
      toast.show("PDF laporan diunduh.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const option = "flex w-full items-start gap-3 px-4 py-2.5 text-left transition hover:bg-krem/60";
  return (
    <>
      <Popover
        label="Unduh PDF"
        className="w-64 py-1.5"
        button={(open) => (
          <span className={cn(className, open && "ring-malam/40")}>
            {busy ? (
              <Spinner className="size-4" />
            ) : (
              <FileDown className="size-4" aria-hidden="true" />
            )}
            {busy ? "Menyiapkan PDF…" : "Unduh PDF"}
          </span>
        )}
      >
        {(close) => (
          <>
            <button
              type="button"
              disabled={busy}
              className={option}
              onClick={() => {
                close();
                get(true);
              }}
            >
              <Image className="mt-0.5 size-4 text-tinta/65" aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-malam">Dengan foto</span>
                <span className="block text-xs text-tinta/65">Lengkap untuk arsip dan laporan</span>
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              className={option}
              onClick={() => {
                close();
                get(false);
              }}
            >
              <ImageOff className="mt-0.5 size-4 text-tinta/65" aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-malam">Tanpa foto</span>
                <span className="block text-xs text-tinta/65">Berkas kecil, cepat dibagikan</span>
              </span>
            </button>
          </>
        )}
      </Popover>
      {error && (
        <p role="alert" className="text-sm font-semibold text-ondel">
          {error}
        </p>
      )}
      <Toast message={toast.message} />
    </>
  );
}
