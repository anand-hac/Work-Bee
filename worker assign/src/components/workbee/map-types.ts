export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  /** worker: available · busy: not available · customer: the customer's own pin · moving: tracked worker */
  kind: "worker" | "busy" | "customer" | "moving";
  photo?: string;
  label?: string;
}

export interface MapViewProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers: MapMarker[];
  radiusKm?: number;
  /** Line drawn between points, as [lng, lat] pairs. */
  route?: [number, number][];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Called with the point the customer taps on the map. */
  onPick?: (point: { lat: number; lng: number }) => void;
  /** Bump to re-centre on `center`. */
  recenterKey?: number;
  className?: string;
}
