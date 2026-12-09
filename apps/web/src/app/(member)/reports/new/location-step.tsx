"use client";

import {
  clampToRadius,
  distanceMeters,
  type LatLng,
  MAX_GPS_ACCURACY_M,
  MAX_INCIDENT_DISTANCE_M,
} from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { LocateFixed, Lock, MapPinOff, MapPinX, RefreshCw, ShieldCheck } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Field, Input, Spinner } from "@/components/ui/form";
import { api, orpc } from "@/lib/api";
import { shortRegion } from "@/lib/format";
import type { ReportForm } from "./form-schema";
import { NearbyWarning } from "./nearby-warning";

const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-malam/60">
      <Spinner />
    </div>
  ),
});

type GpsState = "locating" | "ready" | "denied" | "unavailable";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

/**
 * Street at a point: first the address search through our API (LocationIQ: road, house number,
 * RW), then, when that has nothing or its quota is spent, the nearest named road on the Mapbox
 * map within 100 m (Mapbox's own address search has little for Jakarta).
 */
async function streetAt(p: LatLng, signal: AbortSignal): Promise<string | null> {
  const found = await api.regions.street(p, { signal }).catch(() => null);
  if (found) return found.text;
  return mapboxRoad(p, signal);
}

async function mapboxRoad(p: LatLng, signal: AbortSignal): Promise<string | null> {
  if (!MAPBOX_TOKEN) return null;
  const url = `https://api.mapbox.com/v4/mapbox.mapbox-streets-v8/tilequery/${p.lng},${p.lat}.json?radius=100&layers=road&limit=10&access_token=${MAPBOX_TOKEN}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as { features?: { properties?: { name?: string } }[] };
  return data.features?.find((f) => f.properties?.name)?.properties?.name ?? null;
}

const fmtTime = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export function LocationStep() {
  const { control, setValue, register, formState } = useFormContext<ReportForm>();
  const me = useWatch({ control, name: "reporterLocation" });
  const location = useWatch({ control, name: "location" });
  const categoryId = useWatch({ control, name: "categoryId" });
  // Incident reports keep the point near the reporter; early information may point anywhere.
  const onSite = useWatch({ control, name: "onSite" }) ?? true;
  const [gps, setGps] = useState<GpsState>(me ? "ready" : "locating");
  const [clamped, setClamped] = useState(false);

  const setIncident = useCallback(
    (point: LatLng, center: LatLng) => {
      const inside = onSite ? clampToRadius(center, point, MAX_INCIDENT_DISTANCE_M) : point;
      setClamped(inside !== point);
      setValue("location", inside, { shouldValidate: formState.isSubmitted, shouldDirty: true });
    },
    [setValue, formState.isSubmitted, onSite],
  );

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGps("unavailable");
      return;
    }
    setGps("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const fix = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          capturedAt: new Date(pos.timestamp),
        };
        setValue("reporterLocation", fix, { shouldValidate: true, shouldDirty: true });
        // Start the incident at the volunteer's position, or keep an earlier pick if still allowed.
        setIncident(location ?? fix, fix);
        setGps("ready");
      },
      (error) => setGps(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  }, [location, setIncident, setValue]);

  // Ask for the position as soon as the step opens.
  // biome-ignore lint/correctness/useExhaustiveDependencies: run once on mount
  useEffect(() => {
    if (!me) locate();
  }, []);

  const region = useQuery({
    ...orpc.regions.locate.queryOptions({ input: location ?? { lat: 0, lng: 0 } }),
    enabled: !!location,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const area = region.data;

  // Detail lokasi fills itself from the point (street, kelurahan) until the reporter types in it.
  const text = useWatch({ control, name: "locationText" }) ?? "";
  const [autoText, setAutoText] = useState<string | null>(null);
  const [street, setStreet] = useState<string | null>(null);
  const lat = location ? location.lat.toFixed(4) : null;
  const lng = location ? location.lng.toFixed(4) : null;
  useEffect(() => {
    if (!lat || !lng) return;
    const ctrl = new AbortController();
    streetAt({ lat: Number(lat), lng: Number(lng) }, ctrl.signal)
      .then(setStreet)
      .catch(() => setStreet(null));
    return () => ctrl.abort();
  }, [lat, lng]);
  useEffect(() => {
    if (!area?.village && !street) return;
    const place = [street, area?.village ? `Kel. ${area.village.name}` : null]
      .filter(Boolean)
      .join(", ");
    if (!place || (text && text !== autoText)) return;
    setAutoText(place);
    setValue("locationText", place, { shouldDirty: true, shouldValidate: formState.isSubmitted });
  }, [street, area?.village, text, autoText, setValue, formState.isSubmitted]);

  const distance = me && location ? distanceMeters(me, location) : null;
  const lowAccuracy = onSite && !!me && me.accuracy > MAX_GPS_ACCURACY_M;
  const gpsError = formState.errors.reporterLocation?.message;
  const pointError = formState.errors.location?.message;

  return (
    <div className="space-y-6">
      {/* The distance rule must never read as "go closer": safety first. */}
      {onSite && (
        <Notice tone="ok" icon={ShieldCheck}>
          Utamakan keselamatan Anda. Laporkan dari tempat yang aman; batas {MAX_INCIDENT_DISTANCE_M}{" "}
          m bukan berarti Anda harus mendekat. Jangan mendekati perkelahian, kerumunan, api, atau
          banjir hanya untuk mengambil lokasi atau foto.
        </Notice>
      )}
      {(gps === "denied" || gps === "unavailable") && !me ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-malam px-6 py-10 text-center text-white">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-ondel">
            <MapPinOff className="size-7" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-extrabold">
              {gps === "denied" ? "Izin lokasi ditolak" : "Lokasi perangkat tidak tersedia"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/70">
              Laporan FKDM wajib menyertakan lokasi GPS Anda
              {onSite
                ? `, dan titik kejadian maksimal ${MAX_INCIDENT_DISTANCE_M} m dari posisi Anda.`
                : "."}{" "}
              {gps === "denied"
                ? "Izinkan akses lokasi untuk situs ini di pengaturan browser, lalu coba lagi."
                : "Pastikan GPS/lokasi perangkat aktif, lalu coba lagi."}
            </p>
          </div>
          <button
            type="button"
            onClick={locate}
            className="inline-flex items-center gap-2 rounded-full bg-emas px-5 py-2.5 text-sm font-bold text-malam transition hover:bg-emas-2"
          >
            <RefreshCw className="size-4" aria-hidden="true" /> Coba lagi
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl ring-1 ring-malam/15">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-malam px-4 py-3 text-white">
            <p className="flex items-center gap-2 text-sm text-white/80">
              <LocateFixed className="size-4 text-[#7fb2f5]" aria-hidden="true" />
              {me ? (
                <span>
                  Posisi Anda · akurasi ±{Math.round(me.accuracy)} m · {fmtTime(me.capturedAt)}
                </span>
              ) : (
                <span>Mencari posisi Anda…</span>
              )}
            </p>
            <button
              type="button"
              onClick={locate}
              disabled={gps === "locating"}
              className="inline-flex items-center gap-2 rounded-full bg-emas px-4 py-2 text-sm font-bold text-malam transition hover:bg-emas-2 disabled:opacity-70"
            >
              {gps === "locating" ? (
                <Spinner className="size-4" />
              ) : (
                <RefreshCw className="size-4" aria-hidden="true" />
              )}
              Perbarui lokasi
            </button>
          </div>
          <div className="h-96 bg-krem-2 sm:h-[28rem]">
            {me ? (
              <LocationMap
                me={me}
                radius={onSite ? MAX_INCIDENT_DISTANCE_M : undefined}
                value={location ?? null}
                onChange={(p) => setIncident(p, me)}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-malam/70">
                <Spinner className="size-7" />
                <p className="text-sm">Izinkan akses lokasi bila browser memintanya.</p>
              </div>
            )}
          </div>
          {me && (
            <p className="bg-white px-4 py-3 text-sm text-tinta/70">
              {onSite
                ? `Ketuk peta atau geser penanda merah ke titik kejadian, di dalam lingkaran ${MAX_INCIDENT_DISTANCE_M} m.`
                : "Ketuk peta atau geser penanda merah ke wilayah yang dimaksud informasi ini; boleh jauh dari posisi Anda."}
              {onSite && distance !== null && (
                <span className="font-semibold text-malam">
                  {" "}
                  Jarak dari posisi Anda: {Math.round(distance)} m.
                </span>
              )}
            </p>
          )}
        </div>
      )}

      {lowAccuracy && me && (
        <Notice tone="warn" icon={MapPinX}>
          Akurasi GPS ±{Math.round(me.accuracy)} m terlalu rendah (maks. {MAX_GPS_ACCURACY_M} m).
          Aktifkan GPS atau pindah ke tempat terbuka, lalu ketuk Perbarui lokasi.
        </Notice>
      )}
      {clamped && (
        <Notice tone="warn" icon={MapPinX}>
          Titik kejadian dipindahkan ke tepi lingkaran: maksimal {MAX_INCIDENT_DISTANCE_M} m dari
          posisi Anda.
        </Notice>
      )}
      {gpsError && !lowAccuracy && (
        <Notice tone="error" icon={MapPinX}>
          {gpsError}
        </Notice>
      )}
      {pointError && (
        <Notice tone="error" icon={MapPinX}>
          {pointError}
        </Notice>
      )}
      <NearbyWarning categoryId={categoryId} point={location} />
      {/* Filled from the incident point; read-only because the server decides the region. */}
      <fieldset>
        <legend className="mb-3 flex items-center gap-2 text-sm font-bold text-malam">
          Wilayah
          <span className="inline-flex items-center gap-1 text-xs font-medium text-tinta/70">
            <Lock className="size-3" aria-hidden="true" /> terisi otomatis dari titik di peta
          </span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <RegionField
            label="Kota/Kabupaten"
            value={area?.city ? shortRegion(area.city.name) : undefined}
            loading={!!location && region.isPending}
          />
          <RegionField
            label="Kecamatan"
            value={area?.district?.name}
            loading={!!location && region.isPending}
          />
          <RegionField
            label="Kelurahan"
            value={area?.village?.name}
            loading={!!location && region.isPending}
          />
        </div>
        {location && !region.isPending && !area?.city && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 text-sm font-semibold text-ondel-2"
          >
            <MapPinX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Titik kejadian berada di luar wilayah Jakarta.
          </p>
        )}
      </fieldset>

      <Field
        label="Detail lokasi"
        htmlFor="locationText"
        hint={
          autoText && text === autoText
            ? "Terisi otomatis dari titik di peta. Tambahkan nomor, RT/RW, atau patokan bila perlu."
            : "Nama jalan, RT/RW, atau patokan terdekat."
        }
        error={formState.errors.locationText?.message}
      >
        <Input
          id="locationText"
          placeholder="Contoh: Jl. Galunggung No. 12, depan halte TransJakarta"
          aria-invalid={!!formState.errors.locationText || undefined}
          {...register("locationText")}
        />
      </Field>
    </div>
  );
}

function RegionField({
  label,
  value,
  loading,
}: {
  label: string;
  value?: string;
  loading: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-bold text-tinta/70">{label}</p>
      <p
        className={`flex min-h-[50px] items-center gap-2 rounded-xl border px-4 text-[15px] ${
          value
            ? "border-kelapa/30 bg-kelapa/[0.06] font-semibold text-malam"
            : "border-malam/10 bg-malam/[0.03] text-tinta/70"
        }`}
      >
        {loading ? <Spinner className="size-4" /> : (value ?? "-")}
      </p>
    </div>
  );
}

const TONES = {
  ok: "bg-kelapa/10 text-[#1d6b4c]",
  info: "bg-malam/5 text-malam",
  warn: "bg-emas/15 text-malam",
  error: "bg-ondel/10 text-ondel-2",
};

function Notice({
  tone,
  icon: Icon,
  children,
}: {
  tone: keyof typeof TONES;
  icon: typeof MapPinX;
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${TONES[tone]}`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
