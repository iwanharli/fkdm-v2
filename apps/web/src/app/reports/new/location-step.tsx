"use client";

import { useQuery } from "@tanstack/react-query";
import { Crosshair, MapPinCheck, MapPinX } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Field, Input, inputClass, Spinner } from "@/components/ui/form";
import { api, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ReportForm } from "./form-schema";
import type { LatLng } from "./location-map";

const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-malam/60">
      <Spinner />
    </div>
  ),
});

const PROVINCE = "31";

/** Parent codes of a region code: '31.74.02.1006' -> ['31.74', '31.74.02', '31.74.02.1006']. */
function chain(code: string): string[] {
  const parts = code.split(".");
  return parts.slice(1).map((_, i) => parts.slice(0, i + 2).join("."));
}

function RegionSelect({
  id,
  label,
  parentCode,
  value,
  onChange,
}: {
  id: string;
  label: string;
  parentCode: string | null;
  value: string;
  onChange: (code: string) => void;
}) {
  const options = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: parentCode ?? PROVINCE } }),
    enabled: parentCode !== null,
    staleTime: Number.POSITIVE_INFINITY,
  });
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-bold text-tinta/60">
        {label}
      </label>
      <select
        id={id}
        className={cn(
          inputClass,
          "appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10",
        )}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230b1736' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        }}
        value={value}
        disabled={parentCode === null || options.isPending}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">
          {options.isPending && parentCode !== null ? "Memuat…" : `Pilih ${label.toLowerCase()}`}
        </option>
        {options.data?.map((r) => (
          <option key={r.code} value={r.code}>
            {r.name.replace("Kota Administrasi ", "").replace("Kabupaten Administrasi ", "Kab. ")}
          </option>
        ))}
      </select>
    </div>
  );
}

export function LocationStep() {
  const { control, setValue, register, formState } = useFormContext<ReportForm>();
  const location = useWatch({ control, name: "location" });
  const regionCode = useWatch({ control, name: "regionCode" }) ?? "";
  const [status, setStatus] = useState<"idle" | "locating" | "detected" | "outside" | "denied">(
    "idle",
  );
  const [detectedName, setDetectedName] = useState("");

  const [city = "", district = "", village = ""] = regionCode ? chain(regionCode) : [];

  function setRegion(code: string) {
    setValue("regionCode", code, { shouldValidate: formState.isSubmitted, shouldDirty: true });
  }

  async function setPoint(point: LatLng) {
    setValue("location", point, { shouldDirty: true });
    setStatus("locating");
    const found = await api.regions.locate(point).catch(() => null);
    const deepest = found?.village ?? found?.district ?? found?.city;
    if (!found || !deepest) {
      setStatus("outside");
      return;
    }
    setRegion(deepest.code);
    setDetectedName(
      [
        found.village && `Kel. ${found.village.name}`,
        found.district && `Kec. ${found.district.name}`,
        found.city?.name.replace("Kota Administrasi ", ""),
      ]
        .filter(Boolean)
        .join(", "),
    );
    setStatus("detected");
  }

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setStatus("denied");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setStatus("denied"),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl ring-1 ring-malam/15">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-malam px-4 py-3 text-white">
          <p className="text-sm text-white/75">Ketuk peta atau geser penanda ke titik kejadian.</p>
          <button
            type="button"
            onClick={locateMe}
            className="inline-flex items-center gap-2 rounded-full bg-emas px-4 py-2 text-sm font-bold text-malam transition hover:bg-emas-2"
          >
            {status === "locating" ? (
              <Spinner className="size-4" />
            ) : (
              <Crosshair className="size-4" aria-hidden="true" />
            )}
            Gunakan lokasi saya
          </button>
        </div>
        <div className="h-72 bg-krem-2 sm:h-96">
          <LocationMap value={location ?? null} onChange={setPoint} />
        </div>
      </div>

      {status === "detected" && (
        <p className="flex items-center gap-3 rounded-xl bg-kelapa/10 px-4 py-3 text-sm font-semibold text-kelapa">
          <MapPinCheck className="size-5 shrink-0" aria-hidden="true" /> Terdeteksi: {detectedName}
        </p>
      )}
      {status === "outside" && (
        <p className="flex items-center gap-3 rounded-xl bg-emas/15 px-4 py-3 text-sm font-semibold text-malam">
          <MapPinX className="size-5 shrink-0" aria-hidden="true" /> Titik di luar wilayah Jakarta.
          Pilih wilayah di bawah.
        </p>
      )}
      {status === "denied" && (
        <p className="flex items-center gap-3 rounded-xl bg-emas/15 px-4 py-3 text-sm font-semibold text-malam">
          <MapPinX className="size-5 shrink-0" aria-hidden="true" /> Lokasi perangkat tidak dapat
          diakses. Ketuk titik di peta atau pilih wilayah di bawah.
        </p>
      )}

      <fieldset>
        <legend className="mb-3 text-sm font-bold text-malam">Wilayah</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <RegionSelect
            id="city"
            label="Kota/Kabupaten"
            parentCode={PROVINCE}
            value={city}
            onChange={setRegion}
          />
          <RegionSelect
            id="district"
            label="Kecamatan"
            parentCode={city || null}
            value={district}
            onChange={(c) => setRegion(c || city)}
          />
          <RegionSelect
            id="village"
            label="Kelurahan"
            parentCode={district || null}
            value={village}
            onChange={(c) => setRegion(c || district)}
          />
        </div>
        {formState.errors.regionCode && (
          <p role="alert" className="mt-2 text-sm font-medium text-ondel">
            {formState.errors.regionCode.message}
          </p>
        )}
      </fieldset>

      <Field
        label="Detail lokasi"
        htmlFor="locationText"
        hint="Nama jalan, RT/RW, atau patokan terdekat."
        error={formState.errors.locationText?.message}
      >
        <Input
          id="locationText"
          placeholder="Mis. Jl. Galunggung, depan halte"
          aria-invalid={!!formState.errors.locationText || undefined}
          {...register("locationText")}
        />
      </Field>
    </div>
  );
}
