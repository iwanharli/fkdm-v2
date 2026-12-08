"use client";

import type { LatLng } from "@fkdm/shared";
import { useEffect, useRef } from "react";
import MapView, { type MapRef, Marker, NavigationControl } from "react-map-gl/maplibre";
import { IncidentPin, MAP_STYLE, MapTheme, PersonDot, RadiusCircle } from "@/components/map/base";

/** South-west and north-east corners of a square that just holds the circle. */
const around = (c: LatLng, r: number): [[number, number], [number, number]] => {
  const dLat = r / 111_320;
  const dLng = dLat / Math.cos((c.lat * Math.PI) / 180);
  return [
    [c.lng - dLng, c.lat - dLat],
    [c.lng + dLng, c.lat + dLat],
  ];
};

export default function LocationMap({
  me,
  radius,
  value,
  onChange,
}: {
  /** Volunteer's GPS position: centre of the allowed circle. */
  me: LatLng;
  /** Allowed distance from `me`, drawn as a circle; none for early information. */
  radius?: number;
  /** Incident point. */
  value: LatLng | null;
  onChange: (point: LatLng) => void;
}) {
  const map = useRef<MapRef>(null);

  // Show the whole allowed circle, again whenever the GPS position is refreshed.
  useEffect(() => {
    map.current?.fitBounds(around(me, radius ?? 600), { padding: 24, duration: 900 });
  }, [me, radius]);

  return (
    <MapView
      ref={map}
      initialViewState={{ bounds: around(me, radius ?? 600), fitBoundsOptions: { padding: 24 } }}
      mapStyle={MAP_STYLE}
      style={{ width: "100%", height: "100%" }}
      cursor="crosshair"
      onClick={(e) => onChange({ lat: e.lngLat.lat, lng: e.lngLat.lng })}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <MapTheme />
      {radius !== undefined && <RadiusCircle id="allowed" center={me} radius={radius} />}
      <Marker latitude={me.lat} longitude={me.lng} anchor="center">
        <PersonDot label="Posisi Anda" />
      </Marker>
      {value && (
        <Marker
          latitude={value.lat}
          longitude={value.lng}
          anchor="bottom"
          draggable
          onDragEnd={(e) => onChange({ lat: e.lngLat.lat, lng: e.lngLat.lng })}
        >
          <IncidentPin />
        </Marker>
      )}
    </MapView>
  );
}
