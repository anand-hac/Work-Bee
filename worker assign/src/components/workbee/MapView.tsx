import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPinOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { circleRing } from "@/lib/workbee/geo";
import { cn } from "@/lib/utils";

import type { MapMarker, MapViewProps } from "./map-types";

/** Map style is configurable: set VITE_MAP_STYLE_URL or VITE_TOMTOM_API_KEY. */
const TOMTOM_KEY = import.meta.env["VITE_TOMTOM_API_KEY"] as string | undefined;
const STYLE_URL: string =
  (import.meta.env["VITE_MAP_STYLE_URL"] as string | undefined) ||
  (TOMTOM_KEY
    ? `https://api.tomtom.com/style/1/style/22.2.1-9?key=${TOMTOM_KEY}&map=basic_main`
    : "https://tiles.openfreemap.org/styles/positron");

function markerElement(m: MapMarker): HTMLElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", m.label ?? "Map marker");
  if (m.kind === "customer") {
    el.className = "grid size-9 place-items-center rounded-full bg-primary/35 pulse-live";
    el.innerHTML = '<span class="block size-4 rounded-full bg-brand-black ring-[3px] ring-on-photo"></span>';
    return el;
  }
  el.className = cn(
    "wb-marker relative block rounded-full bg-card shadow-float ring-[3px] transition-transform duration-200",
    m.kind === "moving" ? "size-14 ring-primary" : "size-11",
    m.kind === "worker" && "ring-success",
    m.kind === "busy" && "ring-muted-foreground/60",
  );
  if (m.photo) {
    const img = document.createElement("img");
    img.src = m.photo;
    img.alt = "";
    img.className = cn("size-full rounded-full object-cover", m.kind === "busy" && "grayscale-[0.6]");
    el.appendChild(img);
  }
  return el;
}

export default function MapView({
  center,
  zoom = 12,
  markers,
  radiusKm,
  route,
  selectedId,
  onSelect,
  onPick,
  recenterKey,
  className,
}: MapViewProps) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const live = useRef(new Map<string, { marker: maplibregl.Marker; kind: MapMarker["kind"] }>());
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!box.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: STYLE_URL,
        center: [center.lng, center.lat],
        zoom,
        attributionControl: { compact: true },
      });
    } catch {
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.on("click", (e) => pickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    map.on("load", () => {
      const empty = { type: "FeatureCollection" as const, features: [] };
      map.addSource("wb-radius", { type: "geojson", data: empty });
      map.addSource("wb-route", { type: "geojson", data: empty });
      map.addLayer({ id: "wb-radius-fill", type: "fill", source: "wb-radius", paint: { "fill-color": "#FFC928", "fill-opacity": 0.14 } });
      map.addLayer({ id: "wb-radius-line", type: "line", source: "wb-radius", paint: { "line-color": "#F6B817", "line-width": 2, "line-dasharray": [2, 2] } });
      map.addLayer({
        id: "wb-route-line",
        type: "line",
        source: "wb-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#202020", "line-width": 4, "line-dasharray": [0.2, 2] },
      });
      setReady(true);
    });
    const markersNow = live.current;
    return () => {
      markersNow.forEach((m) => m.marker.remove());
      markersNow.clear();
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; later prop changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Markers: move the ones that stay, add new ones, drop the rest.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const seen = new Set<string>();
    for (const m of markers) {
      seen.add(m.id);
      const cur = live.current.get(m.id);
      if (cur && cur.kind === m.kind) {
        cur.marker.setLngLat([m.lng, m.lat]);
        continue;
      }
      cur?.marker.remove();
      const el = markerElement(m);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        selectRef.current?.(m.id);
      });
      const marker = new maplibregl.Marker({ element: el }).setLngLat([m.lng, m.lat]).addTo(map);
      live.current.set(m.id, { marker, kind: m.kind });
    }
    live.current.forEach((v, id) => {
      if (!seen.has(id)) {
        v.marker.remove();
        live.current.delete(id);
      }
    });
  }, [markers, ready]);

  useEffect(() => {
    live.current.forEach((v, id) => {
      const el = v.marker.getElement();
      el.style.zIndex = id === selectedId ? "5" : "";
      el.firstElementChild?.classList.toggle("scale-125", id === selectedId);
      el.classList.toggle("ring-primary", id === selectedId || v.kind === "moving");
    });
  }, [selectedId, markers, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource("wb-radius") as maplibregl.GeoJSONSource | undefined;
    if (!radiusKm) {
      src?.setData({ type: "FeatureCollection", features: [] });
      return;
    }
    const ring = circleRing(center, radiusKm);
    src?.setData({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } });
    const lngs = ring.map((p) => p[0]);
    const lats = ring.map((p) => p[1]);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 28, duration: 600 },
    );
  }, [radiusKm, center.lat, center.lng, ready, recenterKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource("wb-route") as maplibregl.GeoJSONSource | undefined;
    if (!route || route.length < 2) {
      src?.setData({ type: "FeatureCollection", features: [] });
      return;
    }
    src?.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route } });
  }, [route, ready]);

  // Without a radius, keep the route (or the centre) in view.
  const routeKey = route ? `${route[0]?.join(",")}|${route[route.length - 1]?.join(",")}` : "";
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || radiusKm) return;
    const a = route?.[0];
    const b = route?.[route.length - 1];
    if (a && b && route.length >= 2) {
      map.fitBounds(
        [
          [Math.min(a[0], b[0]), Math.min(a[1], b[1])],
          [Math.max(a[0], b[0]), Math.max(a[1], b[1])],
        ],
        { padding: { top: 90, bottom: 60, left: 60, right: 60 }, duration: 600, maxZoom: 15 },
      );
    } else {
      map.easeTo({ center: [center.lng, center.lat], duration: 500 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, ready, radiusKm, recenterKey, center.lat, center.lng]);

  if (failed) {
    return (
      <div className={cn("grid place-items-center bg-muted p-6 text-center", className)}>
        <div>
          <MapPinOff className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">The map could not start on this device. Use the list view instead.</p>
        </div>
      </div>
    );
  }
  return <div ref={box} className={cn("bg-muted", className)} role="application" aria-label="Map" />;
}
