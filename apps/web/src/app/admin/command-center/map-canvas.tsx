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
const { default: MapView, AttributionControl, Layer, Marker, Source } = lib;
const MAPBOX_PROPS = MAPBOX_TOKEN
  ? {
      mapboxAccessToken: MAPBOX_TOKEN,
      mapStyle: "mapbox://styles/mapbox/standard",
      // Mapbox-only option, so hidden from the MapLibre typing this file is written against.
      ...({ logoPosition: "bottom-right" } as object),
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
/** Mapbox Standard dims custom layers with its night light; full emissive strength keeps them lit. */
const LIT = (kind: "fill" | "line") => (MAPBOX_TOKEN ? { [`${kind}-emissive-strength`]: 1 } : {});

/** The whole world minus Jakarta: one polygon whose holes are the outer rings of its outline. */
function outsideOf(jakarta: RegionShape[]) {
  const holes: number[][][] = [];
  for (const c of jakarta) {
    const g = c.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    for (const poly of polys) if (poly[0]) holes.push(poly[0]);
  }
  return {
    type: "Feature" as const,
    properties: {},
    geometry: {
      type: "Polygon" as const,
      coordinates: [
        [
          [-180, -85],
          [180, -85],
          [180, 85],
          [-180, 85],
          [-180, -85],
        ],
        ...holes,
      ],
    },
  };
}

// Same colours as the v1 map: cities blue, districts green, villages red.
const LEVEL_STYLE: Record<number, { color: string; fill: number; line: number }> = {
  2: { color: "#2563eb", fill: 0.22, line: 2 },
  3: { color: "#16a34a", fill: 0.3, line: 1.5 },
  4: { color: "#dc2626", fill: 0.3, line: 1 },
};

// The same levels at night: lighter tones, a denser fill and thicker edges, so the region
// shapes stand out on the dark (night) base map.
const LEVEL_STYLE_NIGHT: Record<number, { color: string; fill: number; line: number }> = {
  2: { color: "#60a5fa", fill: 0.18, line: 2.5 },
  3: { color: "#4ade80", fill: 0.2, line: 2 },
  4: { color: "#f87171", fill: 0.2, line: 1.6 },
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
/** Mainland Jakarta (the Thousand Islands left out, or the city would be a speck). */
const JAKARTA_BOUNDS: [[number, number], [number, number]] = [
  [106.686, -6.373],
  [106.975, -6.089],
];

/** Fits the region, or mainland Jakarta, into the open part of the map between the panels. */
function frame(m: MapRef, fitTo: RegionShape | null, padding: Padding, duration = 900) {
  m.fitBounds(fitTo ? bounds(fitTo.geometry) : JAKARTA_BOUNDS, {
    padding: { ...padding },
    duration,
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
  jakarta,
  highlightCode = null,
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
  /** Jakarta's cities: everything outside them is veiled (labels too), so Jakarta stands out. */
  jakarta?: RegionShape[];
  /** A region to spotlight (the command center's top-regions slider): gold edge and tint. */
  highlightCode?: string | null;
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
    // Place names of the base map cover the whole area, Bekasi and Tangerang included; the map
    // shows its own region names (Jakarta only, see "regions-label") instead.
    m?.setConfigProperty("basemap", "showPlaceLabels", false);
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
          label: shortRegion(s.name),
          level: s.level,
          selected: s.code === selectedCode ? 1 : 0,
        },
        geometry: s.geometry as GeoJSON.Geometry,
      })),
    }),
    [shapes, selectedCode],
  );
  // One label point per region (the centre of its largest part's box): polygon labels would repeat on
  // every map tile the shape crosses.
  const labels = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: shapes.map((s) => {
        const g = s.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
        const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
        const ring = polys.map((p) => p[0] ?? []).sort((a, b) => b.length - a.length)[0] ?? [];
        const xs = ring.map((c) => c[0] ?? 0);
        const ys = ring.map((c) => c[1] ?? 0);
        return {
          type: "Feature" as const,
          properties: { label: shortRegion(s.name) },
          geometry: {
            type: "Point" as const,
            coordinates: [
              (Math.min(...xs) + Math.max(...xs)) / 2,
              (Math.min(...ys) + Math.max(...ys)) / 2,
            ],
          },
        };
      }),
    }),
    [shapes],
  );
  const level = shapes[0]?.level ?? 2;
  const style = (theme === "dark" ? LEVEL_STYLE_NIGHT : LEVEL_STYLE)[level] ?? LEVEL_STYLE[2];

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

  const started = useRef(false);
  function start() {
    if (started.current || !map.current) return;
    started.current = true;
    // Open framed on the staff member's area (their region, or Jakarta), at once.
    frame(map.current, fitToRef.current, paddingRef.current, 0);
    sync();
    setLoaded(true);
    onMap?.(map.current);
  }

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
        attributionControl={false}
        interactiveLayerIds={["regions-fill"]}
        // Ready once the style is in, not on "load", which also waits for every first tile (3D
        // buildings included) and kept the page's loader up for seconds; tiles fill in after.
        onStyleData={(e) => {
          if (e.dataType === "style") start();
        }}
        onLoad={start}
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
        {/* Credits folded into an (i) button, beside the logo (see .command-center in globals.css). */}
        <AttributionControl compact position="bottom-right" />
        {jakarta && jakarta.length > 0 && (
          <Source id="outside" type="geojson" data={outsideOf(jakarta)}>
            <Layer
              // No slot: above every layer of the style, place labels included.
              id="outside-veil"
              type="fill"
              paint={{
                "fill-color": theme === "dark" ? "#0a1330" : "#f6f1e6",
                "fill-opacity": 0.86,
                ...LIT("fill"),
              }}
            />
          </Source>
        )}
        {layers.regions && (
          <Source id="regions" type="geojson" data={collection}>
            <Layer
              {...UNDER_3D}
              id="regions-fill"
              type="fill"
              paint={{
                "fill-color": style.color,
                ...LIT("fill"),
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
                ...LIT("line"),
                "line-width": [
                  "case",
                  ["==", ["get", "selected"], 1],
                  style.line + 2.5,
                  style.line,
                ],
              }}
            />
            <Layer
              {...UNDER_3D}
              id="regions-highlight-fill"
              type="fill"
              filter={["==", ["get", "code"], highlightCode ?? ""]}
              paint={{ "fill-color": "#f5b82e", "fill-opacity": 0.22, ...LIT("fill") }}
            />
            <Layer
              {...UNDER_3D}
              id="regions-highlight-line"
              type="line"
              filter={["==", ["get", "code"], highlightCode ?? ""]}
              paint={{
                "line-color": "#f5b82e",
                "line-width": 4,
                "line-blur": 0.6,
                ...LIT("line"),
              }}
            />
          </Source>
        )}
        {layers.regions && MAPBOX_TOKEN && (
          <Source id="region-labels" type="geojson" data={labels}>
            <Layer
              id="regions-label"
              type="symbol"
              layout={{
                "text-field": ["get", "label"],
                "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"],
                "text-size": 13,
                "text-letter-spacing": 0.04,
                "text-max-width": 8,
                "symbol-placement": "point",
              }}
              paint={{
                "text-color": theme === "dark" ? "#e6ecf8" : "#0b1736",
                "text-halo-color": theme === "dark" ? "#0a1330" : "#ffffff",
                "text-halo-width": 1.6,
                ...({ "text-emissive-strength": 1 } as object),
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
