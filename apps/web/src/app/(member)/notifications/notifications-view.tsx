"use client";

import type { Notification } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { NotificationIcon } from "@/components/notification-icon";
import { PushToggle } from "@/components/push-toggle";
import { NotificationsSkeleton } from "@/components/skeletons";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { ago } from "@/lib/format";
import { cn } from "@/lib/utils";

export function NotificationsView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const list = useQuery(orpc.notifications.list.queryOptions({ input: { page: 1, pageSize: 50 } }));
  const markRead = useMutation(orpc.notifications.markRead.mutationOptions());

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.notifications.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.reports.key() }),
    ]);

  async function open(n: Notification) {
    if (!n.readAt) await markRead.mutateAsync({ ids: [n.id] }).catch(() => {});
    await refresh();
    if (n.url) router.push(n.url);
  }

  const data = list.data;
  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.25em] text-ondel uppercase">Kotak masuk</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-malam sm:text-3xl">
            Notifikasi
          </h1>
        </div>
        {!!data?.unread && (
          <button
            type="button"
            onClick={async () => {
              await markRead.mutateAsync({});
              await refresh();
            }}
            disabled={markRead.isPending}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-malam ring-1 ring-malam/15 transition hover:ring-malam/40"
          >
            <CheckCheck className="size-4" aria-hidden="true" /> Tandai semua dibaca
          </button>
        )}
      </div>

      <PushToggle className="mb-5" />

      {!data ? (
        list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <NotificationsSkeleton />
        )
      ) : !data.items.length ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-malam/[0.07]">
          <BellOff className="size-9 text-tinta/60" aria-hidden="true" />
          <p className="font-bold text-malam">Belum ada notifikasi</p>
          <p className="text-sm text-tinta/60">
            Kabar tindak lanjut laporan Anda akan muncul di sini.
          </p>
        </div>
      ) : (
        <ul className="appear overflow-hidden rounded-3xl bg-white ring-1 ring-malam/[0.07]">
          {data.items.map((n) => {
            const unread = !n.readAt;
            return (
              <li key={n.id} className="border-b border-malam/[0.06] last:border-0">
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={cn(
                    "flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-krem/60",
                    unread && "bg-emas/[0.07]",
                  )}
                >
                  <span className="mt-0.5">
                    <NotificationIcon n={n} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block text-malam",
                        unread ? "font-extrabold" : "font-semibold",
                      )}
                    >
                      {n.title}
                    </span>
                    {n.body && (
                      <span className="mt-0.5 line-clamp-2 block text-sm text-tinta/65">
                        {n.body}
                      </span>
                    )}
                    <span className="mt-1 block text-xs text-tinta/60">{ago(n.createdAt)}</span>
                  </span>
                  {unread && (
                    <>
                      <span
                        className="mt-2 size-2.5 shrink-0 rounded-full bg-ondel"
                        aria-hidden="true"
                      />
                      <span className="sr-only">Belum dibaca</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
