import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";

const TOMTOM_KEY = import.meta.env["VITE_TOMTOM_API_KEY"] as string | undefined;
const STYLE_URL: string =
  (import.meta.env["VITE_MAP_STYLE_URL"] as string | undefined) ||
  (TOMTOM_KEY
    ? `https://api.tomtom.com/style/1/style/22.2.1-9?key=${TOMTOM_KEY}&map=basic_main`
    : "https://tiles.openfreemap.org/styles/positron");

// Default fallback center (Bengaluru) if geocoding is unavailable.
const DEFAULT_COORDS: [number, number] = [77.6412, 12.9719];

async function geocodeAddress(query: string): Promise<[number, number] | null> {
  if (!TOMTOM_KEY || !query.trim()) return null;
  try {
    const url = `https://api.tomtom.com/search/2/geocode/${encodeURIComponent(query)}.json?key=${encodeURIComponent(TOMTOM_KEY)}&limit=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: Array<{ position?: { lat?: number; lon?: number } }> };
    const pos = data.results?.[0]?.position;
    if (typeof pos?.lon === "number" && typeof pos?.lat === "number") {
      return [pos.lon, pos.lat];
    }
  } catch {
    /* ignore network errors */
  }
  return null;
}

export default function JobMapClient({
  address,
  area,
  fallback,
}: {
  address: string;
  area: string;
  fallback: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let map: maplibregl.Map | null = null;

    const start = async () => {
      if (!containerRef.current) return;
      const dest =
        (await geocodeAddress(address)) ??
        (await geocodeAddress(`${area}, Bengaluru`)) ??
        DEFAULT_COORDS;

      if (cancelled || !containerRef.current) return;
      try {
        map = new maplibregl.Map({
          container: containerRef.current,
          style: STYLE_URL,
          center: dest,
          zoom: 13.5,
          attributionControl: { compact: true },
        });
      } catch {
        setFailed(true);
        return;
      }

      const pin = document.createElement("div");
      pin.className = "h-4 w-4 rounded-full bg-charcoal ring-4 ring-primary shadow-md";
      new maplibregl.Marker({ element: pin }).setLngLat(dest).addTo(map);
    };

    void start();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [address, area]);

  if (failed) return <>{fallback}</>;
  return <div ref={containerRef} className="h-[180px] w-full bg-secondary" role="application" aria-label="Job location map" />;
}
