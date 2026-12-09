"use client";

import type { MapPoint, RegionShape } from "@fkdm/shared";
import "mapbox-gl/dist/mapbox-gl.css";
import { version as MAPBOX_GL_VERSION } from "mapbox-gl/package.json";
import type { MapLayerMouseEvent } from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as mapbox from "react-map-gl/mapbox";
import type { MapRef } from "react-map-gl/maplibre";

export type { MapRef };

import * as maplibre from "react-map-gl/maplibre";
import Supercluster, { type ClusterProperties } from "supercluster";
import { MAP_STYLE, MapTheme } from "@/components/map/base";
import { shortRegion } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

// With a Mapbox token this map is 3D: Mapbox GL JS and the Standard style (buildings and
// landmarks, a tilted view, its own night lighting). Without one: MapLibre and the shared base
// map. Both react-map-gl endpoints take the same props, so one body serves both.
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const lib = (MAPBOX_TOKEN ? mapbox : maplibre) as unknown as typeof maplibre;
const { default: MapView, Layer, Marker, Source } = lib;
const MAPBOX_PROPS = MAPBOX_TOKEN
  ? {
      mapboxAccessToken: MAPBOX_TOKEN,
      mapStyle: "mapbox://styles/mapbox/standard",
      language: "id",
      maxPitch: 70,
      // Loaded unbundled from public/vendor (scripts/copy-map-workers.mjs); typed against the
      // MapLibre MapView this file is written for (see `lib`).
      mapLib: loadMapboxGl() as never,
    }
  : { mapStyle: MAP_STYLE };
/** Mapbox GL as a plain script (the version in the URL keeps browser caches honest). */
function loadMapboxGl() {
  const w = window as { mapboxgl?: unknown };
  if (w.mapboxgl) return Promise.resolve(w.mapboxgl);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `/vendor/mapbox-gl.js?v=${MAPBOX_GL_VERSION}`;
    script.onload = () => resolve(w.mapboxgl);
    script.onerror = () => reject(new Error("Mapbox GL gagal dimuat"));
    document.head.append(script);
  });
}

/** Region shapes sit under the 3D buildings and the labels of the Standard style. */
const UNDER_3D = MAPBOX_TOKEN ? { slot: "middle" } : {};

// Same colours as the v1 map: cities blue, districts green, villages red.
const LEVEL_STYLE: Record<number, { color: string; fill: number; line: number }> = {
  2: { color: "#2563eb", fill: 0.22, line: 2 },
  3: { color: "#16a34a", fill: 0.3, line: 1.5 },
  4: { color: "#dc2626", fill: 0.3, line: 1 },
};

export const JAKARTA_VIEW = {
  latitude: -6.2022,
  longitude: 106.8379,
  zoom: 11.2,
  ...(MAPBOX_TOKEN ? { pitch: 50, bearing: -12 } : {}),
};

type PointProps = { code: string; urgent: number; color: string };
type ClusterProps = { urgent: number };

function bounds(geometry: RegionShape["geometry"]): [[number, number], [number, number]] {
  let minX = 180;
  let minY = 90;
  let maxX = -180;
  let maxY = -90;
  const walk = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === "number") {
      const [x, y] = c as [number, number];
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    } else if (Array.isArray(c)) c.forEach(walk);
  };
  walk(geometry.coordinates);
  return [
    [minX, minY],
    [maxX, maxY],
  ];
}

type Padding = { top: number; right: number; bottom: number; left: number };

/** Region bounds, or Jakarta when no region is chosen, inside the open part of the map. */
function frame(m: MapRef, fitTo: RegionShape | null, padding: Padding) {
  const pad = { ...padding };
  if (fitTo) m.fitBounds(bounds(fitTo.geometry), { padding: pad, duration: 900 });
  else
    m.flyTo({
      center: [JAKARTA_VIEW.longitude, JAKARTA_VIEW.latitude],
      zoom: JAKARTA_VIEW.zoom,
      padding: pad,
      duration: 900,
    });
}

export default function MapCanvas({
  shapes,
  selectedCode,
  points,
  activeCode,
  fitTo,
  padding,
  focus,
  fresh,
  layers = { regions: true, points: true, tilt: true },
  recenter = 0,
  onMap,
  onRegionClick,
  onPointClick,
}: {
  shapes: RegionShape[];
  /** A village chosen inside the shown district, drawn with a heavier outline. */
  selectedCode: string | null;
  points: MapPoint[];
  activeCode: string | null;
  /** Region to frame; null frames all of Jakarta. */
  fitTo: RegionShape | null;
  /** Space the floating panels cover, so framing and flights centre in the open map. */
  padding: Padding;
  /** A point to fly to; a new `key` flies again to the same place. */
  focus: { lng: number; lat: number; key: number } | null;
  /** Reports that arrived while the page was open: their markers ripple. */
  fresh: ReadonlySet<string>;
  /** What the map shows: region shapes, report markers, the tilted 3D view. */
  layers?: { regions: boolean; points: boolean; tilt: boolean };
  /** Bump to frame the current region again. */
  recenter?: number;
  /** The map once loaded, for the page's own controls (zoom, compass). */
  onMap?: (map: MapRef) => void;
  onRegionClick: (shape: RegionShape) => void;
  onPointClick: (code: string) => void;
}) {
  const map = useRef<MapRef>(null);
  const [view, setView] = useState<{ bbox: [number, number, number, number]; zoom: number } | null>(
    null,
  );
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);
  const hoveredId = useRef<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  // The panel layout: read when the map moves, but a layout change alone does not move it.
  const paddingRef = useRef(padding);
  paddingRef.current = padding;
  const { theme } = useTheme();

  // Standard style: day or night lighting with the theme.
  useEffect(() => {
    if (!MAPBOX_TOKEN || !loaded || !theme) return;
    const m = map.current?.getMap() as unknown as {
      setConfigProperty: (scope: string, key: string, value: unknown) => void;
    };
    m?.setConfigProperty("basemap", "lightPreset", theme === "dark" ? "night" : "day");
  }, [loaded, theme]);

  const collection = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: shapes.map((s, i) => ({
        type: "Feature" as const,
        id: i,
        properties: {
          code: s.code,
          name: s.name,
          level: s.level,
          selected: s.code === selectedCode ? 1 : 0,
        },
        geometry: s.geometry as GeoJSON.Geometry,
      })),
    }),
    [shapes, selectedCode],
  );
  const level = shapes[0]?.level ?? 2;
  const style = LEVEL_STYLE[level] ?? LEVEL_STYLE[2];

  const index = useMemo(() => {
    const sc = new Supercluster<PointProps, ClusterProps>({
      radius: 60,
      maxZoom: 17,
      map: (p) => ({ urgent: p.urgent }),
      reduce: (acc, p) => {
        acc.urgent += p.urgent;
      },
    });
    sc.load(
      points.map((p) => ({
        type: "Feature" as const,
        properties: {
          code: p.code,
          urgent: p.urgency === "high" ? 1 : 0,
          color: p.color ?? "#64748b",
        },
        geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
      })),
    );
    return sc;
  }, [points]);

  const clusters = useMemo(
    () => (view ? index.getClusters(view.bbox, Math.floor(view.zoom)) : []),
    [index, view],
  );

  const sync = useCallback(() => {
    const m = map.current;
    if (!m) return;
    const b = m.getBounds();
    setView({ bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: m.getZoom() });
  }, []);

  // Frame the chosen region (or Jakarta) whenever it changes, or on request (recenter).
  const fitToRef = useRef(fitTo);
  fitToRef.current = fitTo;
  useEffect(() => {
    if (map.current) frame(map.current, fitTo, paddingRef.current);
  }, [fitTo]);
  useEffect(() => {
    if (recenter && map.current) frame(map.current, fitToRef.current, paddingRef.current);
  }, [recenter]);

  useEffect(() => {
    if (!loaded) return;
    map.current?.easeTo({ pitch: layers.tilt && MAPBOX_TOKEN ? 50 : 0, duration: 800 });
  }, [layers.tilt, loaded]);

  useEffect(() => {
    if (!focus) return;
    map.current?.flyTo({
      center: [focus.lng, focus.lat],
      zoom: Math.max(map.current.getZoom(), 16),
      padding: paddingRef.current,
      duration: 1600,
      essential: true,
    });
  }, [focus]);

  function onMove(e: MapLayerMouseEvent) {
    const f = e.features?.[0];
    const m = map.current?.getMap();
    if (!m) return;
    if (hoveredId.current !== null)
      m.setFeatureState({ source: "regions", id: hoveredId.current }, { hover: false });
    if (f && typeof f.id === "number") {
      hoveredId.current = f.id;
      m.setFeatureState({ source: "regions", id: f.id }, { hover: true });
      setHover({ name: String(f.properties.name), x: e.point.x, y: e.point.y });
    } else {
      hoveredId.current = null;
      setHover(null);
    }
  }

  return (
    <div className="relative h-full w-full">
      <MapView
        ref={map}
        initialViewState={JAKARTA_VIEW}
        minZoom={9.5}
        {...MAPBOX_PROPS}
        style={{ width: "100%", height: "100%" }}
        interactiveLayerIds={["regions-fill"]}
        onLoad={() => {
          sync();
          setLoaded(true);
          if (map.current) onMap?.(map.current);
        }}
        onMoveEnd={sync}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => {
          const f = e.features?.[0];
          const shape = f && shapes.find((s) => s.code === f.properties.code);
          if (shape) onRegionClick(shape);
        }}
        cursor={hover ? "pointer" : "grab"}
      >
        {!MAPBOX_TOKEN && <MapTheme />}
        {layers.regions && (
          <Source id="regions" type="geojson" data={collection}>
            <Layer
              {...UNDER_3D}
              id="regions-fill"
              type="fill"
              paint={{
                "fill-color": style.color,
                // Fades when zoomed in, so streets and 3D buildings stay clear under the tint.
                "fill-opacity": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  13,
                  [
                    "case",
                    ["boolean", ["feature-state", "hover"], false],
                    style.fill + 0.15,
                    style.fill,
                  ],
                  15.5,
                  ["case", ["boolean", ["feature-state", "hover"], false], 0.12, 0.04],
                ],
              }}
            />
            <Layer
              {...UNDER_3D}
              id="regions-line"
              type="line"
              paint={{
                "line-color": style.color,
                "line-width": [
                  "case",
                  ["==", ["get", "selected"], 1],
                  style.line + 2.5,
                  style.line,
                ],
              }}
            />
          </Source>
        )}

        {layers.points &&
          clusters.map((c) => {
            const [lng, lat] = c.geometry.coordinates as [number, number];
            if ("cluster" in c.properties && c.properties.cluster) {
              const props = c.properties as ClusterProperties & ClusterProps;
              const size = props.point_count < 10 ? 38 : props.point_count < 100 ? 44 : 52;
              return (
                <Marker key={`c${c.id}`} latitude={lat} longitude={lng}>
                  <button
                    type="button"
                    aria-label={`${props.point_count} laporan${props.urgent ? `, ${props.urgent} mendesak` : ""}. Perbesar`}
                    onClick={() => {
                      const zoom = index.getClusterExpansionZoom(Number(c.id));
                      map.current?.easeTo({
                        center: [lng, lat],
                        zoom: Math.min(zoom, 18),
                        duration: 600,
                      });
                    }}
                    className={cn("map-cluster", props.urgent > 0 && "urgent")}
                    style={{ width: size, height: size }}
                  >
                    {props.point_count}
                    {props.urgent > 0 && <span className="map-cluster-warn">⚠</span>}
                  </button>
                </Marker>
              );
            }
            const p = c.properties as PointProps;
            return (
              <Marker key={p.code} latitude={lat} longitude={lng}>
                <button
                  type="button"
                  aria-label={`Laporan ${p.code}${p.urgent ? ", mendesak" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPointClick(p.code);
                  }}
                  className={cn(
                    "map-point",
                    p.urgent ? "urgent" : undefined,
                    activeCode === p.code && "active",
                    fresh.has(p.code) && "fresh",
                  )}
                  style={
                    { "--marker-color": p.urgent ? "#dc2626" : p.color } as React.CSSProperties
                  }
                >
                  {p.urgent ? "⚠" : null}
                </button>
              </Marker>
            );
          })}
      </MapView>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg bg-malam/90 px-2.5 py-1 text-xs font-semibold text-white shadow-lg"
          style={{ left: hover.x + 14, top: hover.y + 14 }}
        >
          {shortRegion(hover.name)}
        </div>
      )}
    </div>
  );
}
