"use client";

import type { MapPoint, RegionShape } from "@fkdm/shared";
import type { MapLayerMouseEvent } from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapView, {
  Layer,
  type MapRef,
  Marker,
  NavigationControl,
  Source,
} from "react-map-gl/maplibre";
import Supercluster, { type ClusterProperties } from "supercluster";
import { MAP_STYLE, MapTheme } from "@/components/map/base";
import { shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

// Same colours as the v1 map: cities blue, districts green, villages red.
const LEVEL_STYLE: Record<number, { color: string; fill: number; line: number }> = {
  2: { color: "#2563eb", fill: 0.22, line: 2 },
  3: { color: "#16a34a", fill: 0.3, line: 1.5 },
  4: { color: "#dc2626", fill: 0.3, line: 1 },
};

export const JAKARTA_VIEW = { latitude: -6.2022, longitude: 106.8379, zoom: 11.2 };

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

export default function MapCanvas({
  shapes,
  selectedCode,
  points,
  activeCode,
  fitTo,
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
  onRegionClick: (shape: RegionShape) => void;
  onPointClick: (code: string) => void;
}) {
  const map = useRef<MapRef>(null);
  const [view, setView] = useState<{ bbox: [number, number, number, number]; zoom: number } | null>(
    null,
  );
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);
  const hoveredId = useRef<number | null>(null);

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

  // Frame the chosen region (or Jakarta) whenever it changes.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (fitTo) m.fitBounds(bounds(fitTo.geometry), { padding: 60, duration: 900 });
    else
      m.flyTo({
        center: [JAKARTA_VIEW.longitude, JAKARTA_VIEW.latitude],
        zoom: JAKARTA_VIEW.zoom,
        duration: 900,
      });
  }, [fitTo]);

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
        mapStyle={MAP_STYLE}
        style={{ width: "100%", height: "100%" }}
        interactiveLayerIds={["regions-fill"]}
        onLoad={sync}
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
        <NavigationControl position="top-left" showCompass={false} />
        <MapTheme />
        <Source id="regions" type="geojson" data={collection}>
          <Layer
            id="regions-fill"
            type="fill"
            paint={{
              "fill-color": style.color,
              "fill-opacity": [
                "case",
                ["boolean", ["feature-state", "hover"], false],
                style.fill + 0.15,
                style.fill,
              ],
            }}
          />
          <Layer
            id="regions-line"
            type="line"
            paint={{
              "line-color": style.color,
              "line-width": ["case", ["==", ["get", "selected"], 1], style.line + 2.5, style.line],
            }}
          />
        </Source>

        {clusters.map((c) => {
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
                )}
                style={{ "--marker-color": p.urgent ? "#dc2626" : p.color } as React.CSSProperties}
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
