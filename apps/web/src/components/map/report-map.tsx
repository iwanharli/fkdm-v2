"use client";

import { type LatLng, MAX_INCIDENT_DISTANCE_M } from "@fkdm/shared";
import { useEffect, useRef } from "react";
import MapView, { type MapRef, Marker, NavigationControl } from "react-map-gl/maplibre";
import { IncidentPin, MAP_STYLE, MapTheme, PersonDot, RadiusCircle } from "./base";

/** Read-only map of a report: incident pin, reporter's GPS position and the allowed-distance circle. */
export default function ReportMap({
  incident,
  reporter,
  overlay = false,
}: {
  incident: LatLng;
  reporter: LatLng | null;
  /** A panel floats over the top: center the pin below it and keep the credits small. */
  overlay?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapRef>(null);
  // MapLibre follows window resizes only; the card can settle its width after the map is drawn
  // (fonts, sidebar), which left part of it blank. Follow the container instead.
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(() => map.current?.resize());
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className="size-full">
      <MapView
        ref={map}
        initialViewState={{
          latitude: incident.lat,
          longitude: incident.lng,
          zoom: 17.5,
          ...(overlay && { padding: { top: 140, bottom: 40, left: 0, right: 0 } }),
        }}
        attributionControl={overlay ? { compact: true } : undefined}
        // MapLibre opens the compact credits on wide maps; start them folded (the "i" opens them).
        onLoad={(e) => {
          if (!overlay) return;
          const el = e.target.getContainer().querySelector(".maplibregl-ctrl-attrib");
          el?.classList.remove("maplibregl-compact-show");
          el?.removeAttribute("open");
        }}
        mapStyle={MAP_STYLE}
        style={{ width: "100%", height: "100%" }}
        cooperativeGestures
      >
        <NavigationControl position="top-right" showCompass={false} />
        <MapTheme />
        {reporter && (
          <RadiusCircle id="report-radius" center={reporter} radius={MAX_INCIDENT_DISTANCE_M} />
        )}
        {reporter && (
          <Marker latitude={reporter.lat} longitude={reporter.lng} anchor="center">
            <PersonDot label="Posisi pelapor" />
          </Marker>
        )}
        <Marker latitude={incident.lat} longitude={incident.lng} anchor="bottom">
          <IncidentPin />
        </Marker>
      </MapView>
    </div>
  );
}
