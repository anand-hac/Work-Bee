import { AREAS, CATEGORIES, categoryById, type Area } from "./catalog";
import type { Category, Worker } from "./types";

const norm = (s: string) => s.trim().toLowerCase();

/** True when the worker's name, profession, category or any skill contains the query. */
export function workerMatches(worker: Worker, query: string): boolean {
  const q = norm(query);
  if (!q) return true;
  const hay = [worker.name, worker.profession, categoryById(worker.categoryId).name, ...worker.skills];
  return hay.some((h) => h.toLowerCase().includes(q));
}

export type Suggestion =
  | { kind: "category"; label: string; category: Category }
  | { kind: "skill"; label: string; category: Category }
  | { kind: "area"; label: string; area: Area };

/** Professions, skills, areas and PIN codes that match what the customer typed. */
export function suggest(query: string, limit = 6): Suggestion[] {
  const q = norm(query);
  if (!q) return [];
  const out: Suggestion[] = [];
  for (const area of AREAS) {
    if (area.pin.startsWith(q) || area.name.toLowerCase().includes(q)) {
      out.push({ kind: "area", label: `${area.name} · ${area.pin}`, area });
    }
  }
  for (const category of CATEGORIES) {
    if (category.name.toLowerCase().includes(q)) out.push({ kind: "category", label: category.name, category });
  }
  for (const category of CATEGORIES) {
    for (const skill of category.skills) {
      if (skill.toLowerCase().includes(q)) out.push({ kind: "skill", label: skill, category });
    }
  }
  return out.slice(0, limit);
}
