"use client";

import type { Notification } from "@fkdm/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { NotificationIcon } from "@/components/notification-icon";
import { PushToggle } from "@/components/push-toggle";
import { NotificationsSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { PagerBar } from "@/components/ui/pagination";
import { orpc } from "@/lib/api";
import { ago } from "@/lib/format";
import { cn } from "@/lib/utils";

const DEFAULT_PAGE_SIZE = 20;

/** "Hari ini", "Kemarin", or the date, in Jakarta time. */
export function dayLabel(d: Date, now = new Date()) {
  const key = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (key(d) === key(now)) return "Hari ini";
  if (key(d) === key(yesterday)) return "Kemarin";
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function NotificationsView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const list = useQuery({
    ...orpc.notifications.list.queryOptions({ input: { page, pageSize } }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const markRead = useMutation(orpc.notifications.markRead.mutationOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.notifications.key() });

  async function open(n: Notification) {
    if (!n.readAt) await markRead.mutateAsync({ ids: [n.id] }).catch(() => {});
    await refresh();
    if (n.url) router.push(n.url);
  }

  const data = list.data;
  // Consecutive notifications of the same day share one heading.
  const groups: { label: string; items: Notification[] }[] = [];
  for (const n of data?.items ?? []) {
    const label = dayLabel(n.createdAt);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }

  return (
    <>
      <PageHeader
        title="Notifikasi"
        subtitle={
          data?.unread
            ? `${data.unread} belum dibaca`
            : "Laporan baru dan tindak lanjut di wilayah Anda"
        }
        actions={
          !!data?.unread && (
            <button
              type="button"
              onClick={async () => {
                await markRead.mutateAsync({});
                await refresh();
              }}
              disabled={markRead.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-malam shadow-sm ring-1 ring-malam/10 transition hover:ring-malam/30 disabled:opacity-60"
            >
              <CheckCheck className="size-4" aria-hidden="true" /> Tandai semua dibaca
            </button>
          )
        }
      />
      <PushToggle className="mb-5" />

      {!data ? (
        list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <NotificationsSkeleton />
        )
      ) : !data.items.length ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white text-center ring-1 ring-malam/[0.07]">
          <BellOff className="size-9 text-tinta/60" aria-hidden="true" />
          <p className="font-bold text-malam">Belum ada notifikasi</p>
          <p className="text-sm text-tinta/55">Laporan baru di wilayah Anda akan muncul di sini.</p>
        </div>
      ) : (
        <>
          <div className="appear space-y-5">
            {groups.map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h2 className="mb-2 px-1 text-sm font-bold text-malam/70">{g.label}</h2>
                <ul className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
                  {g.items.map((n) => (
                    <li key={n.id} className="border-b border-malam/[0.06] last:border-0">
                      <button
                        type="button"
                        onClick={() => open(n)}
                        className={cn(
                          "flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-krem/50",
                          !n.readAt && "bg-emas/[0.07]",
                        )}
                      >
                        <NotificationIcon n={n} />
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block truncate text-malam",
                              n.readAt ? "font-semibold" : "font-extrabold",
                            )}
                          >
                            {n.title}
                          </span>
                          {n.body && (
                            <span className="block truncate text-sm text-tinta/60">{n.body}</span>
                          )}
                        </span>
                        <span className="shrink-0 text-xs text-tinta/60">
                          {n.createdAt.toLocaleTimeString("id-ID", {
                            timeZone: "Asia/Jakarta",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          <span className="sr-only"> ({ago(n.createdAt)})</span>
                        </span>
                        <span
                          className={cn(
                            "size-2.5 shrink-0 rounded-full",
                            n.readAt ? "bg-transparent" : "bg-ondel",
                          )}
                          aria-hidden="true"
                        />
                        {!n.readAt && <span className="sr-only">Belum dibaca</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <PagerBar
            page={page}
            pageSize={pageSize}
            total={data.total}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setPage(1);
            }}
            noun="notifikasi"
            loading={list.isPlaceholderData}
          />
        </>
      )}
    </>
  );
}
