"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CircleCheckBig, CloudOff, RefreshCw, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui/form";
import { api, apiErrorMessage, orpc } from "@/lib/api";
import {
  isNetworkError,
  listOutbox,
  type OutboxItem,
  putOutbox,
  removeOutbox,
} from "@/lib/report-outbox";

/** Tell the banner a report was just queued (same tab). */
export const OUTBOX_EVENT = "fkdm-outbox-changed";
const RETRY_MS = 30_000;

/**
 * Sends the reports that waited for signal, whenever the app is open: at start, when the phone
 * comes back online, and every 30 s while some wait. Shows what waits, what failed, what went.
 */
export function ReportOutboxBanner({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<OutboxItem[]>([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string[]>([]);
  const busy = useRef(false);

  const reload = useCallback(() => listOutbox(userId).then(setItems), [userId]);

  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    try {
      for (const item of await listOutbox(userId)) {
        if (item.error) continue;
        try {
          const { code } = await api.reports.create(item.input);
          await removeOutbox(item.key);
          setSent((s) => [...s, code]);
          queryClient.invalidateQueries({ queryKey: orpc.reports.key() });
        } catch (error) {
          if (isNetworkError(error)) break; // Still no signal: try again later.
          await putOutbox({ ...item, error: apiErrorMessage(error) });
        }
      }
    } finally {
      busy.current = false;
      setSending(false);
      reload();
    }
  }, [userId, queryClient, reload]);

  useEffect(() => {
    flush();
    const onChange = () => reload();
    window.addEventListener("online", flush);
    window.addEventListener(OUTBOX_EVENT, onChange);
    return () => {
      window.removeEventListener("online", flush);
      window.removeEventListener(OUTBOX_EVENT, onChange);
    };
  }, [flush, reload]);

  const waiting = items.filter((i) => !i.error);
  useEffect(() => {
    if (!waiting.length) return;
    const t = setInterval(() => navigator.onLine && flush(), RETRY_MS);
    return () => clearInterval(t);
  }, [waiting.length, flush]);

  const failed = items.filter((i) => i.error);
  if (!waiting.length && !failed.length && !sent.length) return null;

  return (
    <div className="mb-6 space-y-2">
      {waiting.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#eaf1ff] px-5 py-4 text-sm text-malam ring-1 ring-[#1f6fd1]/20">
          <CloudOff className="size-5 shrink-0 text-[#1f6fd1]" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <b>{waiting.length} laporan menunggu sinyal.</b> Laporan tersimpan di ponsel ini dan
            terkirim otomatis saat sinyal kembali. Jangan keluar dari akun sebelum terkirim.
          </span>
          <button
            type="button"
            onClick={flush}
            disabled={sending}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-bold text-malam ring-1 ring-malam/10 transition hover:bg-krem disabled:opacity-70"
          >
            {sending ? (
              <Spinner className="size-3.5" />
            ) : (
              <RefreshCw className="size-3.5" aria-hidden="true" />
            )}
            Kirim sekarang
          </button>
        </div>
      )}
      {failed.map((i) => (
        <div
          key={i.key}
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-2xl bg-ondel/[0.07] px-5 py-4 text-sm text-malam ring-1 ring-ondel/25"
        >
          <TriangleAlert className="size-5 shrink-0 text-ondel" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <b>Laporan “{i.input.title}” tidak bisa dikirim.</b> {i.error}
          </span>
          <button
            type="button"
            onClick={() => removeOutbox(i.key).then(reload)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold text-ondel transition hover:bg-ondel/10"
          >
            <X className="size-3.5" aria-hidden="true" /> Hapus
          </button>
        </div>
      ))}
      {sent.map((code) => (
        <div
          key={code}
          className="flex flex-wrap items-center gap-3 rounded-2xl bg-kelapa/10 px-5 py-4 text-sm text-malam ring-1 ring-kelapa/25"
        >
          <CircleCheckBig className="size-5 shrink-0 text-kelapa" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <b>Laporan tertunda sudah terkirim.</b> Kode {code}.
          </span>
          <Link href={`/reports/${code}`} className="font-bold text-ondel">
            Lihat
          </Link>
          <button
            type="button"
            onClick={() => setSent((s) => s.filter((c) => c !== code))}
            aria-label="Tutup"
            className="rounded-full p-1 text-tinta/60 hover:bg-malam/5"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
