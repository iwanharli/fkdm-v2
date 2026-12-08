"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Laptop, LogOut, MonitorSmartphone, Smartphone } from "lucide-react";
import { useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { authClient } from "@/lib/auth";
import { deviceName, isMobileUa } from "@/lib/device";
import { ago } from "@/lib/format";
import { cn } from "@/lib/utils";

const KEY = ["auth", "sessions"];
const SHOWN = 5;

/** Devices signed in to this account; sign out one, or all but this one. */
export function SessionsCard({ tone = "plain" }: { tone?: "plain" | "navy" }) {
  const qc = useQueryClient();
  const current = authClient.useSession();
  const sessions = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data, error } = await authClient.listSessions();
      if (error) throw error;
      return [...(data ?? [])].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
    },
  });
  const revoke = useMutation({
    mutationFn: async (token: string) => authClient.revokeSession({ token }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  const revokeOthers = useMutation({
    mutationFn: async () => authClient.revokeOtherSessions(),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  const [all, setAll] = useState(false);
  const currentToken = current.data?.session.token;
  // This device first, then the most recently active.
  const list = [...(sessions.data ?? [])].sort(
    (a, b) => Number(b.token === currentToken) - Number(a.token === currentToken),
  );
  const shown = all ? list : list.slice(0, SHOWN);
  const others = (sessions.data ?? []).filter((s) => s.token !== currentToken).length;

  return (
    <Card
      tone={tone}
      icon={MonitorSmartphone}
      title="Perangkat yang masuk"
      action={
        others > 0 ? (
          <button
            type="button"
            onClick={() => revokeOthers.mutate()}
            disabled={revokeOthers.isPending}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition",
              tone === "navy"
                ? "text-white/90 ring-1 ring-white/25 hover:bg-white/10"
                : "text-ondel ring-1 ring-ondel/30 hover:bg-ondel/5",
            )}
          >
            {revokeOthers.isPending ? (
              <Spinner className="size-3.5" />
            ) : (
              <LogOut className="size-3.5" />
            )}
            Keluarkan {others} perangkat lain
          </button>
        ) : undefined
      }
    >
      {/* Wait for this device's session too, so it is never offered a "Keluarkan" button. */}
      {!sessions.data || !currentToken ? (
        sessions.isError ? (
          <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} compact />
        ) : (
          <ListSkeleton label="perangkat" count={3} />
        )
      ) : (
        <>
          <ul className="divide-y divide-malam/[0.06]">
            {shown.map((s) => {
              const mine = s.token === currentToken;
              const Icon = isMobileUa(s.userAgent) ? Smartphone : Laptop;
              return (
                <li key={s.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-malam/[0.05] text-malam">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-bold text-malam">
                      {deviceName(s.userAgent)}
                      {mine && (
                        <span className="rounded-full bg-kelapa/15 px-2 py-0.5 text-[11px] font-bold text-[#1d6b4c]">
                          Perangkat ini
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-tinta/55">
                      {[s.ipAddress, `aktif ${ago(new Date(s.updatedAt))}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {!mine && (
                    <button
                      type="button"
                      onClick={() => revoke.mutate(s.token)}
                      disabled={revoke.isPending}
                      className={cn(buttonClass.secondary, "px-3 py-1.5 text-xs")}
                    >
                      Keluarkan
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {list.length > SHOWN && (
            <button
              type="button"
              onClick={() => setAll((a) => !a)}
              className="mt-3 w-full rounded-xl py-2 text-sm font-semibold text-malam ring-1 ring-malam/10 transition hover:bg-malam/5"
            >
              {all ? "Tampilkan lebih sedikit" : `Tampilkan semua (${list.length} perangkat)`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
