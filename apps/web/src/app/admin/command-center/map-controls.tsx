"use client";

import { Box, Expand, LocateFixed, Minus, Navigation2, Plus, Shrink } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { GLASS } from "./cc-ui";
import type { MapRef } from "./map-canvas";

/** Same switch as the map itself: with a token the map is 3D and can turn. */
const MAPBOX = !!process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

export function LayerButton({
  label,
  on,
  onClick,
  children,
}: {
  label: string;
  on?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "grid size-8 place-items-center rounded-lg transition",
        on === undefined
          ? "text-malam hover:bg-malam/5"
          : on
            ? "bg-malam text-white shadow"
            : "text-tinta/70 hover:bg-malam/5",
      )}
    >
      {children}
    </button>
  );
}

/** Zoom and compass, in the command center's own style (the map's built-in controls are off). */
export function MapControls({
  map,
  tilt,
  onTilt,
  onRecenter,
  focus,
  onFocus,
}: {
  map: MapRef | null;
  tilt: boolean;
  onTilt: () => void;
  onRecenter: () => void;
  focus: boolean;
  onFocus: () => void;
}) {
  const [bearing, setBearing] = useState(0);
  useEffect(() => {
    if (!map) return;
    const m = map.getMap();
    const update = () => setBearing(m.getBearing());
    update();
    m.on("rotate", update);
    return () => {
      m.off("rotate", update);
    };
  }, [map]);
  const button =
    "grid size-8 place-items-center rounded-lg text-malam transition hover:bg-malam/[0.06] active:scale-95 disabled:opacity-40";
  return (
    <div
      className={cn(
        GLASS,
        "cc-zoom absolute top-[68px] left-3 z-10 flex flex-col gap-0.5 rounded-xl p-1 max-lg:top-[112px]",
      )}
      role="toolbar"
      aria-label="Kontrol peta"
      aria-orientation="vertical"
    >
      <button
        type="button"
        className={button}
        disabled={!map}
        onClick={() => map?.zoomIn({ duration: 300 })}
        aria-label="Perbesar peta"
        title="Perbesar"
      >
        <Plus className="size-4" />
      </button>
      <button
        type="button"
        className={button}
        disabled={!map}
        onClick={() => map?.zoomOut({ duration: 300 })}
        aria-label="Perkecil peta"
        title="Perkecil"
      >
        <Minus className="size-4" />
      </button>
      <span className="mx-2 my-0.5 h-px bg-malam/10" />
      <button
        type="button"
        className={cn(button, focus && "bg-malam text-white hover:bg-malam")}
        onClick={onFocus}
        aria-pressed={focus}
        aria-label={focus ? "Tampilkan semua kartu" : "Sembunyikan semua kartu"}
        title={focus ? "Tampilkan kartu" : "Fokus peta"}
      >
        {focus ? <Shrink className="size-4" /> : <Expand className="size-4" />}
      </button>
      <button
        type="button"
        className={button}
        disabled={!map}
        onClick={onRecenter}
        aria-label="Pusatkan wilayah"
        title="Pusatkan wilayah"
      >
        <LocateFixed className="size-4" />
      </button>
      {MAPBOX && (
        <>
          <button
            type="button"
            className={cn(button, tilt && "bg-malam text-white hover:bg-malam")}
            disabled={!map}
            onClick={onTilt}
            aria-pressed={tilt}
            aria-label="Tampilan 3D"
            title="Tampilan 3D"
          >
            <Box className="size-4" />
          </button>
          <button
            type="button"
            className={button}
            disabled={!map}
            onClick={() => map?.easeTo({ bearing: 0, duration: 600 })}
            aria-label="Hadapkan peta ke utara"
            title="Hadapkan ke utara"
          >
            <Navigation2
              className="size-4 fill-ondel text-ondel transition-transform"
              style={{ transform: `rotate(${-bearing}deg)` }}
            />
          </button>
        </>
      )}
    </div>
  );
}
