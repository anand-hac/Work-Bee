import { lazy, Suspense, type ReactNode } from "react";

const LazyJobMap = lazy(() => import("./JobMapClient"));

export function JobMap({
  address,
  area,
  fallback,
}: {
  address: string;
  area: string;
  fallback: ReactNode;
}) {
  if (typeof window === "undefined") return <>{fallback}</>;
  return (
    <Suspense fallback={fallback}>
      <LazyJobMap address={address} area={area} fallback={fallback} />
    </Suspense>
  );
}
