import { lazy, Suspense } from "react";

import { cn } from "@/lib/utils";

import type { MapViewProps } from "./map-types";

// The map library only runs in a browser, so it loads on demand.
const MapView = lazy(() => import("./MapView"));

export function WbMap(props: MapViewProps) {
  return (
    <Suspense fallback={<div className={cn("animate-pulse bg-muted", props.className)} />}>
      <MapView {...props} />
    </Suspense>
  );
}
