/**
 * The catalogue: service categories and live professionals loaded from the shared PostgreSQL API.
 * Components read WORKERS and CATEGORIES after the app shell has called startApp().
 */
import { apiRequest } from "@/integrations/api/client";

import { ago } from "./dates";
import { IMG, imageFor } from "./images";
import type { Category, CategoryId, Review, Worker } from "./types";

export const SLOTS = ["08:00 AM", "10:00 AM", "12:00 PM", "02:00 PM", "04:00 PM", "06:00 PM"];
export const RADIUS_OPTIONS = [5, 10, 20, 30, 50];

export interface Area {
  id: string;
  name: string;
  pin: string;
  lat: number;
  lng: number;
}

export const AREAS: Area[] = [
  { id: "indiranagar", name: "Indiranagar", pin: "560038", lat: 12.9719, lng: 77.6412 },
  { id: "koramangala", name: "Koramangala", pin: "560034", lat: 12.9352, lng: 77.6245 },
  { id: "hsr", name: "HSR Layout", pin: "560102", lat: 12.9116, lng: 77.6474 },
  { id: "whitefield", name: "Whitefield", pin: "560066", lat: 12.9698, lng: 77.75 },
  { id: "jayanagar", name: "Jayanagar", pin: "560041", lat: 12.9299, lng: 77.5826 },
  { id: "mgroad", name: "MG Road", pin: "560001", lat: 12.9756, lng: 77.6069 },
];
export const CITY = "Bengaluru";

const STATIC_CATEGORIES: Category[] = [
  { id: "electrician", name: "Electrician", image: IMG.cat.electrician, blurb: "Wiring, switches, fans, lights & MCB panels", skills: ["House wiring", "Fan installation", "Lighting", "MCB panels", "Inverters", "Switchboards"], fromPrice: 249 },
  { id: "plumber", name: "Plumber", image: IMG.cat.plumber, blurb: "Leaks, taps, pipes, motors & bathroom fittings", skills: ["Leak repair", "Tap & mixer", "Pipe fitting", "Water tank", "Drain cleaning"], fromPrice: 249 },
  { id: "carpenter", name: "Carpenter", image: IMG.cat.carpenter, blurb: "Furniture assembly, doors, hinges & custom woodwork", skills: ["Furniture repair", "Door hinges", "Locks & latches", "Cupboard work", "Shelving"], fromPrice: 299 },
  { id: "painter", name: "Painter", image: IMG.cat.painter, blurb: "Interior walls, exterior coats, waterproofing & touch-ups", skills: ["Interior painting", "Wall putty", "Waterproofing", "Texture paint", "Wood polish"], fromPrice: 499 },
  { id: "ac-technician", name: "AC Technician", image: IMG.cat["ac-technician"], blurb: "AC servicing, gas refill, installation & cooling checks", skills: ["AC service", "Gas refill", "Split AC install", "Uninstallation", "PCB repair"], fromPrice: 399 },
  { id: "appliance-repair", name: "Appliance Repair", image: IMG.cat["appliance-repair"], blurb: "Washing machines, fridges, microwaves & geysers", skills: ["Washing machine", "Refrigerator", "Microwave", "Geyser", "RO purifier"], fromPrice: 349 },
  { id: "house-cleaning", name: "House Cleaning", image: IMG.cat["house-cleaning"], blurb: "Deep home cleaning, kitchen degreasing & sofa spa", skills: ["Full home deep clean", "Kitchen cleaning", "Bathroom clean", "Sofa & carpet"], fromPrice: 599 },
  { id: "cleaner", name: "Cleaner", image: IMG.cat.cleaner, blurb: "Everyday sweep, mop, dusting & room help", skills: ["Daily cleaning", "Dishwashing", "Dusting", "Balcony clean"], fromPrice: 199 },
  { id: "mechanic", name: "Mechanic", image: IMG.cat.mechanic, blurb: "Two-wheeler & car servicing, battery & brake checks", skills: ["Bike service", "Car checkup", "Battery jumpstart", "Brake repair", "Oil change"], fromPrice: 299 },
  { id: "construction", name: "Construction", image: IMG.cat.construction, blurb: "Masonry, tile fixing, plastering & minor civil work", skills: ["Tile fixing", "Plastering", "Brickwork", "Drilling & anchoring"], fromPrice: 499 },
  { id: "gardener", name: "Gardener", image: IMG.cat.gardener, blurb: "Lawn care, terrace gardens, pruning & repotting", skills: ["Pruning", "Soil & compost", "Lawn trimming", "Pest care"], fromPrice: 299 },
  { id: "delivery-helper", name: "Delivery Helper", image: IMG.cat["delivery-helper"], blurb: "Shifting luggage, furniture moving & local errands", skills: ["Heavy lifting", "Home shifting", "Packing", "Local pickup"], fromPrice: 249 },
  { id: "other", name: "Other Services", image: IMG.cat.other, blurb: "General handyman & custom home jobs", skills: ["General handyman", "Curtain rods", "Wall mounting", "Odd jobs"], fromPrice: 199 },
];

export const CATEGORIES: Category[] = [...STATIC_CATEGORIES];
export const WORKERS: Worker[] = [];
/** Public settings such as support contact details. */
export const CONFIG: Record<string, string> = {
  supportEmail: "support@workbee.in",
  supportPhone: "+91 80 4123 4567",
  supportHours: "7 AM – 10 PM daily",
};

const FALLBACK_CATEGORY: Category = { id: "other", name: "Other Services", image: IMG.cat.other, blurb: "", skills: [], fromPrice: 0 };

export const categoryById = (id: CategoryId): Category => CATEGORIES.find((c) => c.id === id) ?? FALLBACK_CATEGORY;
export const workerById = (id: string): Worker | undefined => WORKERS.find((w) => w.id === id);

const VALID_CATEGORIES = new Set<CategoryId>(STATIC_CATEGORIES.map((c) => c.id));

function normalizeCategoryId(raw: unknown): CategoryId {
  const s = String(raw ?? "").toLowerCase() as CategoryId;
  return VALID_CATEGORIES.has(s) ? s : "other";
}

function mapWorkerRow(d: Record<string, unknown>, reviewsByWorker: Map<string, Review[]>): Worker {
  const id = String(d["id"] ?? "");
  const workingDaysRaw = Array.isArray(d["workingDays"]) ? d["workingDays"] : [0, 1, 2, 3, 4, 5, 6];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const workingDays = workingDaysRaw
    .map((x) => (typeof x === "number" ? x : dayNames.indexOf(String(x))))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

  const slots = Array.isArray(d["slots"]) && d["slots"].length > 0 ? d["slots"].map(String) : [...SLOTS];
  const portfolioRaw = Array.isArray(d["portfolio"]) ? (d["portfolio"] as Array<Record<string, unknown>>) : [];
  const rawReviews = reviewsByWorker.get(id) ?? [];

  const isOnline = typeof d["isOnline"] === "boolean" ? d["isOnline"] : typeof d["availableNow"] === "boolean" ? d["availableNow"] : true;
  const ratingNum = typeof d["rating"] === "number" ? d["rating"] : 0;
  const catId = normalizeCategoryId(d["categoryId"]);

  return {
    id,
    name: String(d["name"] ?? "Partner"),
    categoryId: catId,
    profession: String(d["profession"] ?? "Service Professional"),
    photo: imageFor(String(d["photo"] ?? "")) || IMG.cat[catId] || IMG.cat.other,
    verified: Boolean(d["verified"] ?? d["verificationStatus"] === "verified"),
    rating: Number(ratingNum.toFixed(1)),
    reviewCount: typeof d["reviewCount"] === "number" ? d["reviewCount"] : rawReviews.length,
    experienceYears: typeof d["experienceYears"] === "number" ? d["experienceYears"] : 1,
    completedJobs: typeof d["completedJobs"] === "number" ? d["completedJobs"] : 0,
    lat: typeof d["lat"] === "number" ? d["lat"] : 12.9716,
    lng: typeof d["lng"] === "number" ? d["lng"] : 77.5946,
    serviceRadiusKm: typeof d["serviceRadiusKm"] === "number" && d["serviceRadiusKm"] > 0 ? d["serviceRadiusKm"] : 15,
    availableNow: Boolean(isOnline),
    startingPrice: typeof d["startingPrice"] === "number" ? d["startingPrice"] : 299,
    skills: Array.isArray(d["skills"]) ? d["skills"].map(String) : [],
    languages: Array.isArray(d["languages"]) ? d["languages"].map(String) : ["English"],
    areas: Array.isArray(d["areas"]) ? d["areas"].map(String) : [],
    about: String(d["about"] ?? ""),
    workingDays: workingDays.length ? workingDays : [0, 1, 2, 3, 4, 5, 6],
    slots,
    reliability: typeof d["reliability"] === "number" ? d["reliability"] : 0.98,
    portfolio: portfolioRaw.map((p, idx) => ({
      id: String(p["id"] ?? `p-${idx}`),
      title: String(p["title"] ?? "Work photo"),
      description: String(p["description"] ?? ""),
      image: imageFor(String(p["image"] ?? p["src"] ?? "")),
      ...(p["before"] ? { before: imageFor(String(p["before"])) } : {}),
    })),
    reviews: rawReviews,
  };
}

let lastCatalogError: string | null = null;
export const getCatalogError = () => lastCatalogError;

export async function loadCatalog(): Promise<void> {
  CATEGORIES.length = 0;
  CATEGORIES.push(...STATIC_CATEGORIES);

  if (typeof window === "undefined") return;
  try {
    const res = await apiRequest<{
      workers: Array<Record<string, unknown>>;
      reviews: Array<Record<string, unknown>>;
    }>("/api/catalog", { auth: false, timeoutMs: 4000 });

    const reviewsMap = new Map<string, Review[]>();
    for (const r of res.reviews ?? []) {
      const wid = String(r["workerId"] ?? "");
      if (!wid) continue;
      const ts = typeof r["createdAt"] === "number" ? r["createdAt"] : Date.now();
      const list = reviewsMap.get(wid) ?? [];
      list.push({
        id: String(r["id"] ?? ""),
        author: String(r["authorName"] ?? "Customer"),
        rating: Number(r["rating"] ?? 5),
        when: ago(ts),
        text: String(r["body"] ?? ""),
      });
      reviewsMap.set(wid, list);
    }

    const nextWorkers = (res.workers ?? [])
      .map((w) => mapWorkerRow(w, reviewsMap))
      .sort((a, b) => a.name.localeCompare(b.name));

    WORKERS.length = 0;
    WORKERS.push(...nextWorkers);
    lastCatalogError = null;
  } catch (err) {
    lastCatalogError = err instanceof Error ? err.message : String(err);
  }
}

export function subscribeCatalog(onUpdate: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  void loadCatalog().then(onUpdate);
  const timer = setInterval(() => {
    if (document.visibilityState === "visible") {
      void loadCatalog().then(onUpdate);
    }
  }, 4000);
  return () => clearInterval(timer);
}

/** Share of the written reviews at 5, 4, 3, 2 and 1 stars, in percent. */
export function ratingBreakdown(w: Worker): number[] {
  const total = w.reviews.length;
  return [5, 4, 3, 2, 1].map((star) => (total === 0 ? 0 : Math.round((w.reviews.filter((r) => r.rating === star).length / total) * 100)));
}

export const SEARCH_HINTS = [
  "Find an electrician...",
  "Need a plumber?",
  "Looking for a carpenter?",
  "Find an AC technician...",
  "Need a house cleaner?",
];

export const LANGUAGES = ["English", "हिन्दी", "ಕನ್ನಡ", "தமிழ்", "తెలుగు"];

export const FAQS: { q: string; a: string }[] = [
  { q: "How does WorkBee choose a professional for me?", a: "When you pick automatic matching, WorkBee looks at who offers the service, who is free in your slot and who covers your address, then ranks them by skills, distance, availability, rating, experience and reliability." },
  { q: "When is my booking confirmed?", a: "Only after a professional accepts the request. Until then the booking shows as finding a professional." },
  { q: "What is the arrival code?", a: "When your professional arrives you will see a 4-digit code. Share it only at your door. Work can start once the professional enters it correctly." },
  { q: "Can I cancel a booking?", a: "Yes, any time before work starts. Open the booking and choose Cancel booking." },
  { q: "How do I pay?", a: "You pay the professional in cash when the work is done. Online payment will be added later." },
];
