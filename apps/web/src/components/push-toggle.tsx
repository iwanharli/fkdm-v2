"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { BellOff, BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

type State = "loading" | "unsupported" | "blocked" | "off" | "on";

const supported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

/** base64url (the VAPID key) to the bytes PushManager wants. */
function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/**
 * Turns push notifications on or off for this browser (each phone or computer separately).
 * Hidden when the server has no push keys.
 */
export function PushToggle({ className }: { className?: string }) {
  const key = useQuery({
    ...orpc.notifications.pushKey.queryOptions(),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const subscribe = useMutation(orpc.notifications.subscribe.mutationOptions());
  const unsubscribe = useMutation(orpc.notifications.unsubscribe.mutationOptions());
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!supported()) return setState("unsupported");
    if (Notification.permission === "denied") return setState("blocked");
    navigator.serviceWorker
      .getRegistration("/")
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setState(sub ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);

  const publicKey = key.data?.publicKey;
  if (!publicKey || state === "loading") return null;

  async function turnOn() {
    if (!publicKey) return;
    setError(undefined);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(publicKey),
        }));
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      await subscribe.mutateAsync({
        endpoint: json.endpoint,
        keys: json.keys,
        userAgent: navigator.userAgent.slice(0, 300),
      });
      setState("on");
    } catch {
      setError("Notifikasi tidak dapat diaktifkan di perangkat ini.");
    }
  }

  async function turnOff() {
    setError(undefined);
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await unsubscribe.mutateAsync({ endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe();
    }
    setState("off");
  }

  const busy = subscribe.isPending || unsubscribe.isPending;
  const on = state === "on";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-malam/[0.07]",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl",
          on ? "bg-kelapa/15 text-[#1d6b4c]" : "bg-malam/[0.06] text-tinta/60",
        )}
      >
        {on ? (
          <BellRing className="size-[18px]" aria-hidden="true" />
        ) : (
          <BellOff className="size-[18px]" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-bold text-malam">
          {on ? "Notifikasi di perangkat ini aktif" : "Notifikasi di perangkat ini"}
        </p>
        <p className="text-xs text-tinta/60">
          {state === "unsupported"
            ? "Browser ini belum mendukung. Di iPhone, tambahkan FKDM ke Layar Utama lalu buka dari sana."
            : state === "blocked"
              ? "Diblokir di pengaturan browser. Izinkan notifikasi untuk situs ini, lalu muat ulang."
              : on
                ? "Laporan, keputusan, komentar, dan peringatan muncul walau aplikasi tidak dibuka."
                : "Terima pemberitahuan walau aplikasi tidak dibuka."}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-xs font-semibold text-ondel">
            {error}
          </p>
        )}
      </div>
      {(state === "on" || state === "off") && (
        <button
          type="button"
          disabled={busy}
          onClick={on ? turnOff : turnOn}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition disabled:opacity-60",
            on
              ? "text-malam ring-1 ring-malam/15 hover:bg-malam/5"
              : "bg-malam text-white hover:bg-malam-2",
          )}
        >
          {busy && <Spinner className="size-3.5" />}
          {on ? "Matikan" : "Aktifkan"}
        </button>
      )}
    </div>
  );
}
