import { Check, LocateFixed, MapPin } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AREAS, CITY } from "@/lib/workbee/catalog";
import { setLocation, useApp } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

import { BottomSheet, inputClass } from "./ui";

export function LocationSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { location } = useApp();
  const [q, setQ] = useState("");
  const [locating, setLocating] = useState(false);
  const term = q.trim().toLowerCase();
  const areas = AREAS.filter((a) => !term || a.name.toLowerCase().includes(term) || a.pin.startsWith(term));

  const useGps = () => {
    if (!("geolocation" in navigator)) {
      toast.error("This device does not share its location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLocation({
          label: "Current location",
          detail: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: "gps",
        });
        toast.success("Using your current location");
        onOpenChange(false);
      },
      () => {
        setLocating(false);
        toast.error("Could not get your location. Allow location access and try again.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Where do you need help?" description="Search by area or PIN code, or use your device location.">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Area name or PIN code"
        aria-label="Search area or PIN code"
        inputMode="search"
        className={inputClass}
      />
      <button
        type="button"
        onClick={useGps}
        disabled={locating}
        className="mt-3 grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-[22px] bg-brand-black p-3.5 text-left text-on-photo outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
      >
        <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
          <LocateFixed className={cn("size-5", locating && "animate-spin")} />
        </span>
        <span>
          <span className="block font-display text-[15px] font-bold">{locating ? "Finding you…" : "Use my current location"}</span>
          <span className="block text-xs opacity-70">Uses this device's GPS</span>
        </span>
      </button>

      <p className="mt-5 mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Areas in {CITY}</p>
      <ul className="space-y-2">
        {areas.map((a) => {
          const active = location.source !== "gps" && location.label === a.name;
          return (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  setLocation({ label: a.name, detail: `${CITY} ${a.pin}`, lat: a.lat, lng: a.lng, source: "area" });
                  onOpenChange(false);
                }}
                className={cn(
                  "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] bg-card p-3 text-left shadow-card outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                  active && "ring-2 ring-primary",
                )}
              >
                <span className="grid size-10 place-items-center rounded-full bg-accent text-honey">
                  <MapPin className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold">{a.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {CITY} · {a.pin}
                  </span>
                </span>
                {active && <Check className="size-5 text-success" aria-label="Selected" />}
              </button>
            </li>
          );
        })}
        {areas.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No area matches “{q}”.</li>}
      </ul>
    </BottomSheet>
  );
}
