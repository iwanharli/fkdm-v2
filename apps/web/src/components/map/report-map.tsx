"use client";

import { type LatLng, MAX_INCIDENT_DISTANCE_M } from "@fkdm/shared";
import MapView, { Marker, NavigationControl } from "react-map-gl/maplibre";
import { IncidentPin, MAP_STYLE, PersonDot, RadiusCircle } from "./base";

/** Read-only map of a report: incident pin, reporter's GPS position and the 50 m circle. */
export default function ReportMap({
  incident,
  reporter,
}: {
  incident: LatLng;
  reporter: LatLng | null;
}) {
  return (
    <MapView
      initialViewState={{ latitude: incident.lat, longitude: incident.lng, zoom: 17.5 }}
      mapStyle={MAP_STYLE}
      style={{ width: "100%", height: "100%" }}
      cooperativeGestures
    >
      <NavigationControl position="top-right" showCompass={false} />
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
  );
}
