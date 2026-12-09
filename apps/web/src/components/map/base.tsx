"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { circleRing, type LatLng } from "@fkdm/shared";
import { type StyleSpecification, setWorkerUrl } from "maplibre-gl";
import { useEffect, useMemo } from "react";
import { Layer, Source, useMap } from "react-map-gl/maplibre";
import { useTheme } from "@/lib/theme";

// Base tiles: our Mapbox style as raster tiles (Static Tiles API, which third-party map libraries
// may use) when NEXT_PUBLIC_MAPBOX_TOKEN and NEXT_PUBLIC_MAPBOX_STYLE ("user/styleId") are set;
// otherwise public OpenStreetMap tiles, which are for light use only (OSM tile usage policy).
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const MAPBOX_STYLE = process.env.NEXT_PUBLIC_MAPBOX_STYLE;

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    base:
      MAPBOX_TOKEN && MAPBOX_STYLE
        ? {
            type: "raster",
            tiles: [
              `https://api.mapbox.com/styles/v1/${MAPBOX_STYLE}/tiles/512/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}`,
            ],
            tileSize: 512,
            maxzoom: 22,
            attribution:
              '© <a href="https://www.mapbox.com/about/maps/" target="_blank">Mapbox</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
          }
        : {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            maxzoom: 19,
            attribution: "© OpenStreetMap contributors",
          },
  },
  layers: [{ id: "base", type: "raster", source: "base" }],
};

/**
 * Night map for the dark theme without a second style: the base raster is inverted
 * (brightness min/max swapped), its hues turned back (180°) and muted. Place inside a MapView.
 */
export function MapTheme() {
  const { current: ref } = useMap();
  const { theme } = useTheme();
  useEffect(() => {
    if (!ref || !theme) return;
    const map = ref.getMap();
    const dark = theme === "dark";
    const apply = () => {
      if (!map.getLayer("base")) return;
      map.setPaintProperty("base", "raster-brightness-min", dark ? 0.92 : 0);
      map.setPaintProperty("base", "raster-brightness-max", dark ? 0.1 : 1);
      map.setPaintProperty("base", "raster-hue-rotate", dark ? 180 : 0);
      map.setPaintProperty("base", "raster-saturation", dark ? -0.45 : 0);
      map.setPaintProperty("base", "raster-contrast", dark ? 0.12 : 0);
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [ref, theme]);
  return null;
}

// Worker copied to public/ by scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

/** Red FKDM pin, anchored at its tip. */
export function IncidentPin() {
  return (
    <svg
      viewBox="0 0 40 52"
      className="h-12 w-10 drop-shadow-[0_6px_8px_rgba(11,23,54,0.45)]"
      aria-label="Titik kejadian"
    >
      <path
        d="M20 51C20 51 38 31 38 19A18 18 0 0 0 2 19C2 31 20 51 20 51Z"
        fill="#d62839"
        stroke="#fff"
        strokeWidth="2.5"
      />
      <path d="M20 9c-3.6 2.7-4.2 5.8 0 9 4.2-3.2 3.6-6.3 0-9Z" fill="#f5b82e" />
      <circle cx="20" cy="22.5" r="3" fill="#fff" />
    </svg>
  );
}

/** Blue pulsing dot for a person's GPS position. */
export function PersonDot({ label }: { label: string }) {
  return (
    <span className="relative flex size-5" role="img" aria-label={label}>
      <span className="absolute inset-0 animate-ping rounded-full bg-[#2b7de9]/50" />
      <span className="relative size-5 rounded-full border-[3px] border-white bg-[#2b7de9] shadow-md" />
    </span>
  );
}

/** Dashed gold circle showing the allowed reporting radius. */
export function RadiusCircle({
  id,
  center,
  radius,
}: {
  id: string;
  center: LatLng;
  radius: number;
}) {
  const data = useMemo(
    () => ({
      type: "Feature" as const,
      properties: {},
      geometry: { type: "Polygon" as const, coordinates: [circleRing(center, radius)] },
    }),
    [center, radius],
  );
  return (
    <Source id={id} type="geojson" data={data}>
      <Layer
        id={`${id}-fill`}
        type="fill"
        paint={{ "fill-color": "#f5b82e", "fill-opacity": 0.14 }}
      />
      <Layer
        id={`${id}-line`}
        type="line"
        paint={{ "line-color": "#c98f0a", "line-width": 2, "line-dasharray": [2, 1.5] }}
      />
    </Source>
  );
}
