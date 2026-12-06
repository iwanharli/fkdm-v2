"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { circleRing, type LatLng } from "@fkdm/shared";
import { type StyleSpecification, setWorkerUrl } from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import MapView, {
  Layer,
  type MapRef,
  Marker,
  NavigationControl,
  Source,
} from "react-map-gl/maplibre";

// shortcut: public OpenStreetMap tiles are for light use only; switch to a tile provider
// (or self-hosted tiles) before launch, per the OSM tile usage policy.
const STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

// Worker copied to public/ by scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

export default function LocationMap({
  me,
  radius,
  value,
  onChange,
}: {
  /** Volunteer's GPS position: centre of the allowed circle. */
  me: LatLng;
  radius: number;
  /** Incident point. */
  value: LatLng | null;
  onChange: (point: LatLng) => void;
}) {
  const map = useRef<MapRef>(null);

  // Re-centre whenever the GPS position is refreshed.
  useEffect(() => {
    map.current?.flyTo({ center: [me.lng, me.lat], zoom: 18, duration: 900 });
  }, [me]);

  const circle = useMemo(
    () => ({
      type: "Feature" as const,
      properties: {},
      geometry: { type: "Polygon" as const, coordinates: [circleRing(me, radius)] },
    }),
    [me, radius],
  );

  return (
    <MapView
      ref={map}
      initialViewState={{ latitude: me.lat, longitude: me.lng, zoom: 18 }}
      mapStyle={STYLE}
      style={{ width: "100%", height: "100%" }}
      cursor="crosshair"
      onClick={(e) => onChange({ lat: e.lngLat.lat, lng: e.lngLat.lng })}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <Source id="allowed" type="geojson" data={circle}>
        <Layer
          id="allowed-fill"
          type="fill"
          paint={{ "fill-color": "#f5b82e", "fill-opacity": 0.14 }}
        />
        <Layer
          id="allowed-line"
          type="line"
          paint={{ "line-color": "#c98f0a", "line-width": 2, "line-dasharray": [2, 1.5] }}
        />
      </Source>

      {/* Volunteer position */}
      <Marker latitude={me.lat} longitude={me.lng} anchor="center">
        <span className="relative flex size-5" role="img" aria-label="Posisi Anda">
          <span className="absolute inset-0 animate-ping rounded-full bg-[#2b7de9]/50" />
          <span className="relative size-5 rounded-full border-[3px] border-white bg-[#2b7de9] shadow-md" />
        </span>
      </Marker>

      {value && (
        <Marker
          latitude={value.lat}
          longitude={value.lng}
          anchor="bottom"
          draggable
          onDragEnd={(e) => onChange({ lat: e.lngLat.lat, lng: e.lngLat.lng })}
        >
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
        </Marker>
      )}
    </MapView>
  );
}
