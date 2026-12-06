"use client";

import type { LatLng } from "@fkdm/shared";
import { useEffect, useRef } from "react";
import MapView, { type MapRef, Marker, NavigationControl } from "react-map-gl/maplibre";
import { IncidentPin, MAP_STYLE, PersonDot, RadiusCircle } from "@/components/map/base";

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

  return (
    <MapView
      ref={map}
      initialViewState={{ latitude: me.lat, longitude: me.lng, zoom: 18 }}
      mapStyle={MAP_STYLE}
      style={{ width: "100%", height: "100%" }}
      cursor="crosshair"
      onClick={(e) => onChange({ lat: e.lngLat.lat, lng: e.lngLat.lng })}
    >
      <NavigationControl position="top-right" showCompass={false} />
      <RadiusCircle id="allowed" center={me} radius={radius} />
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
