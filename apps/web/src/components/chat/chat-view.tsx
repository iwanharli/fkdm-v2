"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  ExternalLink,
  Hash,
  MessageSquareOff,
  MessagesSquare,
  TriangleAlert,
} from "lucide-react";
import { ChatSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { API_URL } from "@/lib/auth";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Opens the chat client signed in (a plain link: the API redirects with a fresh session). */
export const chatOpenUrl = (room?: string) =>
  `${API_URL}/chat/open${room ? `?room=${encodeURIComponent(room)}` : ""}`;

/** Chat rooms and unread messages; also feeds the menu badges. */
export function useChatStatus(enabled = true) {
  return useQuery({
    ...orpc.chat.status.queryOptions(),
    enabled,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

/** "Kel Pasar Manggis - 31.74.02.1006" → name and region code. */
export function splitRoomName(name: string) {
  const m = /^(.*) - (\d{2}(?:\.[\d.]+)?)$/.exec(name);
  return m ? { name: m[1] ?? name, code: m[2] ?? null } : { name, code: null };
}

const LEVEL: Record<number, string> = {
  2: "Provinsi",
  5: "Kota/Kab.",
  8: "Kecamatan",
  13: "Kelurahan",
};

/** The chat page body for volunteers and staff: open the chat, or jump into one room. */
export function ChatView({ failed = false }: { failed?: boolean }) {
  const status = useChatStatus();

  const data = status.data;
  if (!data)
    return (
      <>
        {status.isError ? (
          <ErrorState error={status.error} onRetry={() => status.refetch()} />
        ) : (
          <ChatSkeleton />
        )}
      </>
    );

  if (!data.enabled)
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white px-6 text-center ring-1 ring-malam/[0.07]">
        <MessageSquareOff className="size-9 text-tinta/40" aria-hidden="true" />
        <p className="font-bold text-malam">Chat belum diaktifkan</p>
        <p className="max-w-md text-sm text-tinta/55">
          Server chat belum tersambung. Hubungi admin FKDM bila Anda membutuhkannya.
        </p>
      </div>
    );

  return (
    <div className="appear space-y-4">
      {failed && (
        <p
          role="alert"
          className="flex items-center gap-3 rounded-2xl bg-ondel/[0.07] px-5 py-3.5 text-sm font-semibold text-ondel-2 ring-1 ring-ondel/20"
        >
          <TriangleAlert className="size-5 shrink-0" aria-hidden="true" />
          Chat tidak dapat dibuka saat ini. Coba lagi beberapa saat lagi.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="relative isolate overflow-hidden rounded-2xl bg-malam p-6 text-white shadow-[0_8px_24px_-12px_rgba(11,31,69,0.6)]">
          <div
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_100%_0%,rgba(245,184,46,0.16),transparent_55%)]"
            aria-hidden="true"
          />
          <span className="flex size-12 items-center justify-center rounded-2xl bg-emas text-malam">
            <MessagesSquare className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-extrabold">FKDM Web Chat</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/75">
            Berdiskusi, bertanya, dan berbagi informasi dengan pelapor dan petugas di wilayah Anda.
            Anda otomatis masuk ke ruang wilayah sesuai penugasan.
          </p>
          <a
            href={chatOpenUrl()}
            target="_blank"
            rel="noopener"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emas px-5 py-3 text-sm font-bold text-malam transition hover:bg-emas-2"
          >
            Buka chat
            {data.unread > 0 && (
              <span className="rounded-full bg-malam px-1.5 py-0.5 text-[11px] leading-none text-white tabular-nums">
                {nf.format(data.unread)}
              </span>
            )}
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
          <p className="mt-3 text-xs text-white/50">
            Terbuka di tab baru dan langsung masuk dengan akun FKDM Anda.
          </p>
        </section>

        <section className="rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
          <header className="flex min-h-16 items-center justify-between rounded-t-2xl border-b border-malam/[0.07] bg-gradient-to-b from-krem/80 to-krem/30 px-5 py-3.5">
            <h2 className="inline-flex items-center gap-2.5 font-extrabold tracking-tight text-malam">
              <span className="flex size-9 items-center justify-center rounded-xl bg-malam text-emas shadow-sm">
                <MessagesSquare className="size-[18px]" aria-hidden="true" />
              </span>
              Ruang wilayah Anda
            </h2>
            <span className="text-xs text-tinta/50">{nf.format(data.rooms.length)} ruang</span>
          </header>
          {!data.rooms.length ? (
            <p className="px-5 py-10 text-center text-sm text-tinta/55">
              Ruang wilayah Anda disiapkan saat chat pertama kali dibuka.
            </p>
          ) : (
            <ul className="divide-y divide-malam/[0.06]">
              {data.rooms.map((r) => {
                const { name, code } = splitRoomName(r.name);
                const unread = data.counts && r.unread > 0;
                return (
                  <li key={r.id}>
                    <a
                      href={chatOpenUrl(r.id)}
                      target="_blank"
                      rel="noopener"
                      className="group flex items-center gap-3.5 px-5 py-3 transition hover:bg-krem/50"
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl",
                          unread ? "bg-malam text-emas" : "bg-malam/[0.06] text-malam/60",
                        )}
                      >
                        <Hash className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span
                          className={cn(
                            "block truncate text-malam",
                            unread ? "font-extrabold" : "font-semibold",
                          )}
                        >
                          {name}
                        </span>
                        {code && (
                          <span className="text-xs text-tinta/50">
                            {LEVEL[code.length] ?? "Wilayah"} ·{" "}
                            <span className="font-mono">{code}</span>
                          </span>
                        )}
                      </span>
                      {unread && (
                        <span className="rounded-full bg-ondel px-2 py-0.5 text-xs font-bold text-white tabular-nums">
                          {nf.format(r.unread)}
                          <span className="sr-only"> pesan belum dibaca</span>
                        </span>
                      )}
                      <ChevronRight
                        className="size-4 text-tinta/30 transition group-hover:translate-x-0.5 group-hover:text-malam"
                        aria-hidden="true"
                      />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
