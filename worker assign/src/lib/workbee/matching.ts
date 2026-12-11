import { distanceKm } from "./geo";
import type { CategoryId, GeoPoint, Worker } from "./types";

export interface MatchWeights {
  skills: number;
  distance: number;
  availability: number;
  rating: number;
  experience: number;
  reliability: number;
}

/** Ranking weights from the product brief. Pass a different object to rankWorkers to change them. */
export const DEFAULT_WEIGHTS: MatchWeights = {
  skills: 0.3,
  distance: 0.25,
  availability: 0.2,
  rating: 0.1,
  experience: 0.1,
  reliability: 0.05,
};

export interface JobRequest {
  categoryId: CategoryId;
  requiredSkills: string[];
  location: GeoPoint;
  /** YYYY-MM-DD */
  date: string;
  slot: string;
}

/** A slot a worker already holds, used to prevent double booking. */
export interface BusySlot {
  workerId: string;
  date: string;
  slot: string;
}

export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getDay();
}

export function isSlotFree(worker: Worker, date: string, slot: string, busy: BusySlot[]): boolean {
  if (!worker.workingDays.includes(weekdayOf(date))) return false;
  if (!worker.slots.includes(slot)) return false;
  return !busy.some((b) => b.workerId === worker.id && b.date === date && b.slot === slot);
}

export function isEligible(worker: Worker, job: JobRequest, busy: BusySlot[]): boolean {
  if (worker.categoryId !== job.categoryId) return false;
  if (!job.requiredSkills.every((s) => worker.skills.includes(s))) return false;
  if (distanceKm(worker, job.location) > worker.serviceRadiusKm) return false;
  return isSlotFree(worker, job.date, job.slot, busy);
}

export interface RankedWorker {
  worker: Worker;
  score: number;
  distanceKm: number;
}

export function scoreWorker(worker: Worker, job: JobRequest, weights: MatchWeights): number {
  const dist = distanceKm(worker, job.location);
  const parts = {
    skills:
      job.requiredSkills.length === 0
        ? 1
        : job.requiredSkills.filter((s) => worker.skills.includes(s)).length /
          job.requiredSkills.length,
    distance: Math.max(0, 1 - dist / worker.serviceRadiusKm),
    availability: worker.availableNow ? 1 : 0.5,
    rating: worker.rating / 5,
    experience: Math.min(worker.experienceYears, 15) / 15,
    reliability: worker.reliability,
  };
  return (
    parts.skills * weights.skills +
    parts.distance * weights.distance +
    parts.availability * weights.availability +
    parts.rating * weights.rating +
    parts.experience * weights.experience +
    parts.reliability * weights.reliability
  );
}

/** Eligible workers, best match first. */
export function rankWorkers(
  workers: Worker[],
  job: JobRequest,
  busy: BusySlot[],
  weights: MatchWeights = DEFAULT_WEIGHTS,
): RankedWorker[] {
  return workers
    .filter((w) => isEligible(w, job, busy))
    .map((worker) => ({
      worker,
      score: scoreWorker(worker, job, weights),
      distanceKm: distanceKm(worker, job.location),
    }))
    .sort((a, b) => b.score - a.score);
}

export type RequestResponse = "accept" | "reject";

export interface AssignmentResult {
  assigned: RankedWorker | null;
  /** Workers asked, in order, with their answer. */
  attempts: { workerId: string; response: RequestResponse }[];
}

/**
 * Asks ranked workers one at a time and stops at the first acceptance.
 * The job is only assigned once a worker has accepted.
 */
export async function assignJob(
  ranked: RankedWorker[],
  ask: (worker: Worker) => Promise<RequestResponse>,
): Promise<AssignmentResult> {
  const attempts: AssignmentResult["attempts"] = [];
  for (const candidate of ranked) {
    const response = await ask(candidate.worker);
    attempts.push({ workerId: candidate.worker.id, response });
    if (response === "accept") return { assigned: candidate, attempts };
  }
  return { assigned: null, attempts };
}
