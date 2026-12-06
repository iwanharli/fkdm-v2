"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { type StyleSpecification, setWorkerUrl } from "maplibre-gl";
import { useEffect, useRef } from "react";
import MapView, { type MapRef, Marker, NavigationControl } from "react-map-gl/maplibre";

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

const JAKARTA = { latitude: -6.2, longitude: 106.83, zoom: 10.5 };

export type LatLng = { lat: number; lng: number };

export default function LocationMap({
  value,
  onChange,
}: {
  value: LatLng | null;
  onChange: (v: LatLng) => void;
}) {
  const map = useRef<MapRef>(null);

  // Follow the value when it changes from outside (e.g. the GPS button).
  useEffect(() => {
    if (value)
      map.current?.flyTo({
        center: [value.lng, value.lat],
        zoom: Math.max(map.current.getZoom(), 15),
        duration: 900,
      });
  }, [value]);

  return (
    <MapView
      ref={map}
      initialViewState={value ? { latitude: value.lat, longitude: value.lng, zoom: 15 } : JAKARTA}
      mapStyle={STYLE}
      style={{ width: "100%", height: "100%" }}
      cursor="crosshair"
      onClick={(e) => onChange({ lat: e.lngLat.lat, lng: e.lngLat.lng })}
    >
      <NavigationControl position="top-right" showCompass={false} />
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
            aria-label="Titik lokasi"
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
