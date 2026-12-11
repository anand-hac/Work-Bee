import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, List, LocateFixed, Map as MapIcon, MapPin, MapPinOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";

import { LocationSheet } from "@/components/workbee/LocationSheet";
import { EmptyState, IconBtn } from "@/components/workbee/ui";
import { WbMap } from "@/components/workbee/WbMap";
import { CompactCard, MapPreviewCard } from "@/components/workbee/WorkerCards";
import { RADIUS_OPTIONS } from "@/lib/workbee/catalog";
import { setLocation, useApp, workersNear } from "@/lib/workbee/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Map — WorkBee" },
      {
        name: "description",
        content:
          "See available and busy WorkBee professionals around you on a map, within the distance you choose.",
      },
      { property: "og:title", content: "Map — WorkBee" },
      {
        property: "og:description",
        content:
          "See available and busy WorkBee professionals around you on a map, within the distance you choose.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapScreen,
});

function MapScreen() {
  const { location } = useApp();
  const [radius, setRadius] = useState(10);
  const [list, setList] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [locOpen, setLocOpen] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [locating, setLocating] = useState(false);

  // workersNear already drops anyone whose own service area does not reach the customer.
  const near = workersNear(location, radius);
  const free = near.filter((n) => n.worker.availableNow).length;
  const picked = near.find((n) => n.worker.id === selected);

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setRecenter((n) => n + 1);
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
        setRecenter((n) => n + 1);
      },
      () => {
        setLocating(false);
        setRecenter((n) => n + 1);
        toast("Location access is off, so the map is centred on your chosen area.");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="relative h-dvh overflow-hidden">
      {!list && (
        <div className="absolute inset-0">
          <WbMap
            className="size-full"
            center={location}
            radiusKm={radius}
            recenterKey={recenter}
            selectedId={selected}
            onSelect={(id) => id !== "me" && setSelected(id)}
            markers={[
              {
                id: "me",
                lat: location.lat,
                lng: location.lng,
                kind: "customer",
                label: "Your location",
              },
              ...near.map(({ worker: w }) => ({
                id: w.id,
                lat: w.lat,
                lng: w.lng,
                kind: w.availableNow ? ("worker" as const) : ("busy" as const),
                photo: w.photo,
                label: `${w.name}, ${w.profession}, ${w.availableNow ? "available" : "busy"}`,
              })),
            ]}
          />
        </div>
      )}

      <div className={cn("relative z-10 px-4 pt-3", list && "bg-background pb-3")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLocOpen(true)}
            aria-label={`Change location, currently ${location.label}`}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-full bg-card py-2.5 pr-3 pl-3.5 text-left shadow-float outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            <MapPin className="size-4 fill-primary text-brand-black" aria-hidden="true" />
            <span className="truncate text-sm font-semibold">
              {location.label}{" "}
              <span className="font-normal text-muted-foreground">· {location.detail}</span>
            </span>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
          </button>
          <div
            className="flex rounded-full bg-card p-1 shadow-float"
            role="group"
            aria-label="View"
          >
            {[
              { on: !list, icon: MapIcon, label: "Map view", set: false },
              { on: list, icon: List, label: "List view", set: true },
            ].map(({ on, icon: Icon, label, set }) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                aria-pressed={on}
                onClick={() => setList(set)}
                className={cn(
                  "grid size-9 place-items-center rounded-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                  on && "bg-primary text-primary-foreground",
                )}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>

        <div
          className="mt-2.5 flex rounded-full bg-card p-1 shadow-float"
          role="group"
          aria-label="Search radius"
        >
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={radius === r}
              onClick={() => {
                setRadius(r);
                setSelected(null);
              }}
              className="relative flex-1 rounded-full py-2 text-xs font-bold outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              {radius === r && (
                <motion.span
                  layoutId="map-radius"
                  className="absolute inset-0 rounded-full bg-brand-black"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className={cn("relative", radius === r && "text-primary")}>{r} KM</span>
            </button>
          ))}
        </div>

        <p
          className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs font-semibold shadow-float"
          aria-live="polite"
        >
          <span className="font-display text-sm font-extrabold">{near.length}</span>
          {near.length === 1 ? "professional" : "professionals"} within {radius} km
          <span className="inline-flex items-center gap-1 text-success">
            <span className="size-1.5 rounded-full bg-success" /> {free} available
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-muted-foreground" /> {near.length - free} busy
          </span>
        </p>
      </div>

      {list ? (
        <div className="no-scrollbar h-full overflow-y-auto pt-2 pb-64">
          {near.length === 0 ? (
            <EmptyState
              icon={<MapPinOff className="size-7" />}
              title="No one within this distance"
              body="Widen the radius or pick another area."
            />
          ) : (
            <ul className="space-y-3 px-5">
              {near.map((n) => (
                <li key={n.worker.id}>
                  <CompactCard {...n} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="absolute inset-x-4 bottom-[92px] z-10 flex flex-col items-end gap-3">
          <IconBtn
            label="Centre on my current location"
            onClick={locate}
            className="size-12 shadow-float"
          >
            <LocateFixed className={cn("size-5", locating && "animate-spin")} />
          </IconBtn>
          <div className="w-full">
            <AnimatePresence>
              {picked && (
                <MapPreviewCard
                  key={picked.worker.id}
                  {...picked}
                  onClose={() => setSelected(null)}
                />
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      <LocationSheet open={locOpen} onOpenChange={setLocOpen} />
    </div>
  );
}
