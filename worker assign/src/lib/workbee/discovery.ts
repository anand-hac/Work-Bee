import { distanceKm } from "./geo";
import { workerMatches } from "./search";
import type { CategoryId, GeoPoint, Worker } from "./types";

export interface NearbyWorker {
  worker: Worker;
  distanceKm: number;
}

/** Workers whose own service area covers the customer, nearest first. */
export function nearby(workers: Worker[], location: GeoPoint, maxKm = Infinity): NearbyWorker[] {
  return workers
    .map((worker) => ({ worker, distanceKm: distanceKm(worker, location) }))
    .filter((w) => w.distanceKm <= Math.min(maxKm, w.worker.serviceRadiusKm))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export interface Filters {
  radius: number;
  minExp: number;
  minRating: number;
  maxPrice: number;
  availableNow: boolean;
  verified: boolean;
  skills: string[];
  languages: string[];
}

export const DEFAULT_FILTERS: Filters = {
  radius: 20,
  minExp: 0,
  minRating: 0,
  maxPrice: 0,
  availableNow: false,
  verified: false,
  skills: [],
  languages: [],
};

export const SORTS = [
  { id: "recommended", label: "Recommended" },
  { id: "nearest", label: "Nearest" },
  { id: "rating", label: "Highest rated" },
  { id: "experience", label: "Most experienced" },
  { id: "price", label: "Lowest starting price" },
] as const;
export type SortId = (typeof SORTS)[number]["id"];
export const isSortId = (v: unknown): v is SortId => SORTS.some((s) => s.id === v);

/** How many filter groups differ from the defaults (radius excluded: it has its own control). */
export function activeFilterCount(f: Filters): number {
  return (
    Number(f.minExp > 0) +
    Number(f.minRating > 0) +
    Number(f.maxPrice > 0) +
    Number(f.availableNow) +
    Number(f.verified) +
    Number(f.skills.length > 0) +
    Number(f.languages.length > 0)
  );
}

export function filterWorkers(
  list: NearbyWorker[],
  f: Filters,
  opts: { category?: CategoryId | undefined; q?: string | undefined } = {},
): NearbyWorker[] {
  return list.filter(({ worker: w, distanceKm }) => {
    if (distanceKm > f.radius) return false;
    if (opts.category && w.categoryId !== opts.category) return false;
    if (opts.q && !workerMatches(w, opts.q)) return false;
    if (w.experienceYears < f.minExp) return false;
    if (w.rating < f.minRating) return false;
    if (f.maxPrice > 0 && w.startingPrice > f.maxPrice) return false;
    if (f.availableNow && !w.availableNow) return false;
    if (f.verified && !w.verified) return false;
    if (f.skills.length > 0 && !f.skills.some((s) => w.skills.includes(s))) return false;
    if (f.languages.length > 0 && !f.languages.some((l) => w.languages.includes(l))) return false;
    return true;
  });
}

export function sortWorkers(list: NearbyWorker[], sort: SortId): NearbyWorker[] {
  const out = [...list];
  const recommended = (n: NearbyWorker) =>
    (n.worker.rating / 5) * 0.45 + Math.max(0, 1 - n.distanceKm / 20) * 0.35 + (n.worker.availableNow ? 0.2 : 0);
  switch (sort) {
    case "nearest":
      return out.sort((a, b) => a.distanceKm - b.distanceKm);
    case "rating":
      return out.sort((a, b) => b.worker.rating - a.worker.rating || b.worker.reviewCount - a.worker.reviewCount);
    case "experience":
      return out.sort((a, b) => b.worker.experienceYears - a.worker.experienceYears);
    case "price":
      return out.sort((a, b) => a.worker.startingPrice - b.worker.startingPrice);
    default:
      return out.sort((a, b) => recommended(b) - recommended(a));
  }
}
