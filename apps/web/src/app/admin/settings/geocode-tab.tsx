"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CircleAlert,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  MapPinned,
  PlugZap,
  Save,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { StatTile } from "@/components/admin/stat-tile";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Switch } from "./ai-tab";

/** Street names in the report form: LocationIQ key, on/off, and how it was used today. */
export function GeocodeTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const stored = useQuery({
    ...orpc.admin.settings.geocode.queryOptions(),
    refetchInterval: 30_000,
  });
  const save = useMutation(orpc.admin.settings.saveGeocode.mutationOptions());
  const reveal = useMutation(orpc.admin.settings.revealGeocodeKey.mutationOptions());
  const test = useMutation(orpc.admin.settings.testGeocode.mutationOptions());
  const [newKey, setNewKey] = useState("");
  const [shown, setShown] = useState<string | null>(null);

  const s = stored.data;
  if (!s)
    return stored.isError ? (
      <ErrorState error={stored.error} onRetry={() => stored.refetch()} />
    ) : (
      <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
        <ListSkeleton label="pengaturan lokasi" count={3} />
      </div>
    );

  async function persist(next: { enabled?: boolean; apiKey?: string }) {
    if (!s) return;
    try {
      const saved = await save.mutateAsync({
        enabled: next.enabled ?? s.enabled,
        apiKey: next.apiKey,
      });
      queryClient.setQueryData(orpc.admin.settings.geocode.queryKey(), saved);
      setNewKey("");
      setShown(null);
      toast.show(
        next.apiKey === ""
          ? "Kunci LocationIQ dihapus."
          : next.apiKey
            ? "Kunci LocationIQ disimpan."
            : "Pengaturan disimpan.",
      );
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  async function toggleShow() {
    if (shown) return setShown(null);
    setShown((await reveal.mutateAsync({})).apiKey);
  }

  async function copyKey() {
    const key = shown ?? (await reveal.mutateAsync({})).apiKey;
    if (!key) return;
    await navigator.clipboard?.writeText(key).catch(() => {});
    toast.show("Kunci disalin.");
  }

  const active = s.enabled && (s.hasKey || s.envKey);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <Card
          icon={KeyRound}
          title="Kunci API LocationIQ"
          subtitle="Disimpan terenkripsi di server"
        >
          {s.hasKey ? (
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl bg-krem/60 px-4 py-3 font-mono text-sm text-malam ring-1 ring-malam/10">
                {shown ?? `pk.••••••••••••••••••••••••${s.keyTail ?? ""}`}
              </code>
              <button
                type="button"
                onClick={toggleShow}
                className={buttonClass.secondary}
                title={shown ? "Sembunyikan" : "Tampilkan (tercatat di log audit)"}
              >
                {reveal.isPending ? (
                  <Spinner className="size-4" />
                ) : shown ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
                {shown ? "Sembunyikan" : "Tampilkan"}
              </button>
              <button type="button" onClick={copyKey} className={buttonClass.secondary}>
                <Copy className="size-4" aria-hidden="true" /> Salin
              </button>
              <button
                type="button"
                onClick={() => persist({ apiKey: "" })}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-ondel ring-1 ring-ondel/25 hover:bg-ondel/5"
              >
                <Trash2 className="size-4" aria-hidden="true" /> Hapus
              </button>
            </div>
          ) : (
            <p className="mb-3 flex items-center gap-2 text-sm text-tinta/75">
              <CircleAlert className="size-4 text-emas" aria-hidden="true" />
              {s.envKey
                ? "Belum ada kunci di sini; kunci LOCATIONIQ_KEY dari server yang dipakai."
                : "Belum ada kunci. Nama jalan diambil dari peta Mapbox (tanpa nomor dan RW)."}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="password"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder={
                s.hasKey ? "Tempel kunci baru untuk mengganti" : "Tempel Access Token (pk....)"
              }
              autoComplete="off"
              className={cn(inputClass, "min-w-64 flex-1 py-2.5 font-mono text-sm")}
            />
            <button
              type="button"
              disabled={test.isPending || (!newKey.trim() && !s.hasKey && !s.envKey)}
              onClick={async () => {
                const r = await test.mutateAsync({ apiKey: newKey.trim() || undefined });
                toast.show(r.message);
              }}
              className={buttonClass.secondary}
            >
              {test.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <PlugZap className="size-4" aria-hidden="true" />
              )}
              Uji
            </button>
            <button
              type="button"
              disabled={!newKey.trim() || save.isPending}
              onClick={() => persist({ apiKey: newKey.trim() })}
              className={buttonClass.primary}
            >
              <Save className="size-4" aria-hidden="true" /> Simpan kunci
            </button>
          </div>
          <p className="mt-3 text-xs text-tinta/60">
            Daftar gratis di locationiq.com (5.000 pencarian per hari), lalu salin Access Token.
            Setiap kali kunci ditampilkan atau disalin, tercatat di log audit.
          </p>
        </Card>

        <Card
          icon={MapPinned}
          title="Nama jalan di form laporan"
          subtitle="Detail lokasi terisi otomatis"
        >
          <Switch
            checked={s.enabled}
            onChange={(enabled) => persist({ enabled })}
            label="Pakai LocationIQ"
            hint="Jalan, nomor (bila ada), dan RW dari data OpenStreetMap. Bila dimatikan, kuota habis, atau gagal, form memakai jalan terdekat dari peta Mapbox."
          />
        </Card>
      </div>

      <div className="space-y-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm ring-1",
            active
              ? "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25"
              : "bg-emas/15 text-malam ring-emas/40",
          )}
        >
          <MapPinned className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {active
              ? s.pausedUntil
                ? `Kuota LocationIQ habis; memakai Mapbox sampai ${new Date(s.pausedUntil).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}.`
                : "LocationIQ aktif. Mapbox dipakai bila LocationIQ tidak menjawab."
              : "LocationIQ tidak aktif. Form memakai jalan terdekat dari Mapbox."}
          </span>
        </div>
        <StatTile
          index={0}
          icon={MapPinned}
          tone="blue"
          label="Pencarian LocationIQ hari ini"
          value={s.today.lookups}
          note="dari kuota gratis 5.000 per hari"
        />
        <StatTile
          index={1}
          icon={Copy}
          tone="green"
          label="Dari cache"
          value={s.today.cached}
          note="titik yang sama, tanpa memakai kuota"
        />
        <StatTile
          index={2}
          icon={CircleAlert}
          tone="amber"
          label="Memakai Mapbox"
          value={s.today.fallbacks}
          note="LocationIQ mati, tanpa kunci, kuota habis, atau gagal"
        />
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
