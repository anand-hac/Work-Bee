/**
 * App state for the signed-in customer backed by Firebase Auth and the shared PostgreSQL HTTP API.
 * Keeps UI instant on startup and polls live updates cleanly.
 */
import { useSyncExternalStore } from "react";
import { toast } from "sonner";

import { apiRequest } from "@/integrations/api/client";
import {
  getCurrentFirebaseUser,
  isFirebaseConfigured,
  signOutFirebase,
} from "@/integrations/firebase/client";

import { AREAS, categoryById, CITY, getCatalogError, loadCatalog, subscribeCatalog, workerById, WORKERS } from "./catalog";
import { nearby, type NearbyWorker } from "./discovery";
import { distanceKm } from "./geo";
import { rankWorkers, type BusySlot, type JobRequest, type RankedWorker } from "./matching";
import type {
  AppNotification,
  Booking,
  BookingStatus,
  CategoryId,
  CustomerLocation,
  OtpState,
  PaymentMethod,
  SavedAddress,
  SupportTicket,
  Worker,
} from "./types";

export type { NearbyWorker };

export interface Profile {
  name: string;
  email: string;
  phone: string;
}

export interface AppState {
  ready: boolean;
  loadError: boolean;
  syncError: string | null;
  userId: string | null;
  isAdmin: boolean;
  profile: Profile;
  location: CustomerLocation;
  favorites: string[];
  recentlyViewed: string[];
  recentSearches: string[];
  addresses: SavedAddress[];
  bookings: Booking[];
  tickets: SupportTicket[];
  notifications: AppNotification[];
  busy: BusySlot[];
  theme: "light" | "dark";
  language: string;
}

const GUEST: Profile = { name: "Guest", email: "", phone: "" };
const home = AREAS[0] as (typeof AREAS)[number];

let state: AppState = {
  ready: false,
  loadError: false,
  syncError: null,
  userId: null,
  isAdmin: false,
  profile: GUEST,
  location: { label: home.name, detail: `${CITY} ${home.pin}`, lat: home.lat, lng: home.lng, source: "area" },
  favorites: [],
  recentlyViewed: [],
  recentSearches: [],
  addresses: [],
  bookings: [],
  tickets: [],
  notifications: [],
  busy: [],
  theme: "light",
  language: "English",
};
const listeners = new Set<() => void>();

export const getState = (): AppState => state;

function set(patch: Partial<AppState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

const fail = (message: string) => {
  toast.error(message);
  return false;
};

let catalogUnsub: (() => void) | null = null;
let customerPollTimer: ReturnType<typeof setInterval> | null = null;

function mapApiBooking(d: Record<string, unknown>): Booking {
  const rawAddr = typeof d["address"] === "object" && d["address"] !== null ? (d["address"] as Record<string, unknown>) : null;
  const address: SavedAddress = {
    id: String(rawAddr?.["id"] ?? "addr"),
    label: String(d["addressLabel"] ?? rawAddr?.["label"] ?? d["area"] ?? "Address"),
    line: String(d["addressLine"] ?? rawAddr?.["line"] ?? ""),
    lat: typeof d["lat"] === "number" ? d["lat"] : typeof rawAddr?.["lat"] === "number" ? rawAddr["lat"] : home.lat,
    lng: typeof d["lng"] === "number" ? d["lng"] : typeof rawAddr?.["lng"] === "number" ? rawAddr["lng"] : home.lng,
  };

  const normalizeStatus = (s: string): BookingStatus =>
    s === "rejected"
      ? "cancelled"
      : s === "ongoing"
        ? "in_progress"
        : s === "arrived"
          ? "verifying"
          : (s as BookingStatus);

  const rawStatus = String(d["status"] ?? "request_sent");
  const status: BookingStatus = normalizeStatus(rawStatus);

  const history = Array.isArray(d["history"])
    ? (d["history"] as Array<{ status: string; at: number }>).map((h) => ({
        status: normalizeStatus(String(h.status ?? rawStatus)),
        at: Number(h.at ?? Date.now()),
      }))
    : [{ status, at: Number(d["createdAt"] ?? Date.now()) }];

  const rawPay = typeof d["payment"] === "object" && d["payment"] !== null ? (d["payment"] as Record<string, unknown>) : null;
  const paymentStatus = String(d["paymentStatus"] ?? rawPay?.["status"] ?? "unpaid") as "unpaid" | "cash_due" | "paid";
  const methodRaw = d["paymentMethod"] ?? rawPay?.["method"];
  const atRaw = d["paidAt"] ?? rawPay?.["at"];
  const rawRev = typeof d["review"] === "object" && d["review"] !== null ? (d["review"] as { rating?: number; text?: string }) : undefined;
  const rawOtp = typeof d["otp"] === "object" && d["otp"] !== null ? (d["otp"] as OtpState) : null;

  return {
    id: String(d["id"] ?? ""),
    workerId: String(d["workerId"] ?? ""),
    categoryId: String(d["categoryId"] ?? "electrician") as CategoryId,
    skill: String(d["skill"] ?? d["title"] ?? ""),
    description: String(d["description"] ?? ""),
    instructions: String(d["instructions"] ?? ""),
    address,
    date: String(d["date"] ?? ""),
    slot: String(d["slot"] ?? ""),
    method: d["method"] === "auto" ? "auto" : "specific",
    status,
    history,
    estimate: Number(d["estimate"] ?? d["amount"] ?? 0),
    payment: {
      status: paymentStatus,
      ...(typeof methodRaw === "string" ? { method: methodRaw as PaymentMethod } : {}),
      ...(typeof atRaw === "number" ? { at: atRaw } : {}),
    },
    otp: rawOtp,
    ...(rawRev && typeof rawRev.rating === "number" ? { review: { rating: rawRev.rating, text: String(rawRev.text ?? "") } } : {}),
    ...(typeof d["cancelReason"] === "string" ? { cancelReason: d["cancelReason"] } : typeof d["rejectReason"] === "string" ? { cancelReason: d["rejectReason"] } : {}),
    createdAt: Number(d["createdAt"] ?? Date.now()),
  };
}

async function fetchCustomerState(userId: string) {
  if (typeof window === "undefined") return;
  try {
    const res = await apiRequest<{
      customer: { name: string; email: string; phone: string; language: string; location: CustomerLocation | null };
      addresses: SavedAddress[];
      favorites: string[];
      bookings: Array<Record<string, unknown>>;
      notifications: AppNotification[];
      tickets: SupportTicket[];
    }>("/api/customer/me");

    if (state.userId !== userId) return;
    const bookings = (res.bookings ?? []).map(mapApiBooking);
    const busy: BusySlot[] = bookings
      .filter((b) => b.status !== "cancelled" && b.status !== "completed")
      .map((b) => ({ workerId: b.workerId, date: b.date, slot: b.slot }));

    set({
      profile: {
        name: res.customer.name || state.profile.name,
        email: res.customer.email || state.profile.email,
        phone: res.customer.phone || "",
      },
      language: res.customer.language || "English",
      ...(res.customer.location ? { location: res.customer.location } : {}),
      addresses: res.addresses ?? [],
      favorites: res.favorites ?? [],
      bookings,
      busy,
      notifications: res.notifications ?? [],
      tickets: res.tickets ?? [],
      syncError: null,
    });
  } catch (err) {
    set({ syncError: err instanceof Error ? err.message : String(err) });
  }
}

function stopCustomerPoll() {
  if (customerPollTimer) {
    clearInterval(customerPollTimer);
    customerPollTimer = null;
  }
}

function startCustomerPoll(userId: string) {
  stopCustomerPoll();
  void fetchCustomerState(userId);
  if (typeof window !== "undefined") {
    customerPollTimer = setInterval(() => {
      if (document.visibilityState === "visible" && state.userId === userId) {
        void fetchCustomerState(userId);
      }
    }, 4000);
  }
}

let syncing: Promise<void> | null = null;

/** Brings state in line with the current Firebase session. Safe to call repeatedly. */
export function syncSession(): Promise<void> {
  if (!isFirebaseConfigured()) return Promise.resolve();
  syncing ??= (async () => {
    try {
      const fbUser = await getCurrentFirebaseUser();
      if (!fbUser) {
        stopCustomerPoll();
        if (state.userId) {
          set({
            userId: null,
            isAdmin: false,
            profile: GUEST,
            favorites: [],
            addresses: [],
            bookings: [],
            tickets: [],
            notifications: [],
            busy: [],
          });
        }
        return;
      }
      if (fbUser.uid !== state.userId) {
        set({
          userId: fbUser.uid,
          profile: { name: fbUser.name, email: fbUser.email, phone: "" },
        });
        startCustomerPoll(fbUser.uid);
      }
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

let starting: Promise<void> | null = null;

/** Opens the UI immediately and syncs PostgreSQL catalog & customer data in the background. */
export function startApp(): Promise<void> {
  starting ??= (async () => {
    if (!catalogUnsub && typeof window !== "undefined") {
      catalogUnsub = subscribeCatalog(() => {
        set({ syncError: getCatalogError() });
      });
    }
    void syncSession();
    set({ ready: true, loadError: false, syncError: getCatalogError() });
  })();
  return starting;
}

export async function refreshLive() {
  await loadCatalog();
  if (state.userId) await fetchCustomerState(state.userId);
  set({ syncError: getCatalogError() });
}

export async function signOut() {
  if (isFirebaseConfigured()) await signOutFirebase();
  await syncSession();
}

/* ---------- discovery ---------- */

export const workersNear = (location: { lat: number; lng: number }, maxKm = Infinity): NearbyWorker[] => nearby(WORKERS, location, maxKm);

export const busySlots = (): BusySlot[] => state.busy;

/* ---------- preferences ---------- */

export const setLocation = (location: CustomerLocation) => {
  set({ location });
  if (state.userId) {
    void apiRequest("/api/customer/me", { method: "PATCH", body: { location } }).catch(() => {});
  }
};

/** Returns the new state, or null when nobody is signed in. */
export function toggleFavorite(workerId: string): boolean | null {
  const { favorites, userId } = state;
  if (!userId) return null;
  const on = !favorites.includes(workerId);
  set({ favorites: on ? [workerId, ...favorites] : favorites.filter((f) => f !== workerId) });
  void apiRequest("/api/customer/favorites", { method: "POST", body: { workerId, on } }).catch(() => {
    set({ favorites });
    fail("Could not update favourites.");
  });
  return on;
}

export function markViewed(workerId: string) {
  const rest = state.recentlyViewed.filter((id) => id !== workerId);
  set({ recentlyViewed: [workerId, ...rest].slice(0, 8) });
}

export function addRecentSearch(q: string) {
  const term = q.trim();
  if (!term) return;
  const rest = state.recentSearches.filter((s) => s.toLowerCase() !== term.toLowerCase());
  set({ recentSearches: [term, ...rest].slice(0, 6) });
}
export const clearRecentSearches = () => set({ recentSearches: [] });

export async function updateProfile(patch: { name: string; phone: string }): Promise<boolean> {
  const { userId, profile } = state;
  if (!userId) return false;
  try {
    await apiRequest("/api/customer/me", { method: "PATCH", body: patch });
    set({ profile: { ...profile, ...patch } });
    return true;
  } catch {
    return fail("Could not save your details.");
  }
}

export function setLanguage(language: string) {
  set({ language });
  if (state.userId) {
    void apiRequest("/api/customer/me", { method: "PATCH", body: { language } }).catch(() => {});
  }
}

export function setTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem("workbee-theme", theme);
  } catch {
    /* storage unavailable */
  }
  set({ theme });
}

export function restoreTheme() {
  try {
    if (localStorage.getItem("workbee-theme") === "dark") setTheme("dark");
  } catch {
    /* storage unavailable */
  }
}

export async function addAddress(a: Omit<SavedAddress, "id">): Promise<boolean> {
  if (!state.userId) return false;
  try {
    const res = await apiRequest<{ address: SavedAddress }>("/api/customer/addresses", { method: "POST", body: a });
    set({ addresses: [...state.addresses, res.address] });
    return true;
  } catch {
    return fail("Could not save the address.");
  }
}

export async function removeAddress(id: string): Promise<boolean> {
  if (!state.userId) return false;
  try {
    await apiRequest(`/api/customer/addresses/${encodeURIComponent(id)}`, { method: "DELETE" });
    set({ addresses: state.addresses.filter((a) => a.id !== id) });
    return true;
  } catch {
    return fail("Could not remove the address.");
  }
}

/* ---------- bookings ---------- */

export interface BookingDraft {
  workerId: string | null;
  categoryId: CategoryId;
  skill: string;
  description: string;
  instructions: string;
  address: SavedAddress;
  date: string;
  slot: string;
  method: "specific" | "auto";
}

export type SubmitStage = { stage: "finding" } | { stage: "request_sent"; worker: Worker };

export type SubmitResult =
  | { ok: true; booking: Booking }
  | { ok: false; reason: "no_worker" | "slot_taken" | "out_of_range" | "error" };

export function candidatesFor(draft: BookingDraft): RankedWorker[] {
  const job: JobRequest = {
    categoryId: draft.categoryId,
    requiredSkills: draft.skill ? [draft.skill] : [],
    location: draft.address,
    date: draft.date,
    slot: draft.slot,
  };
  const pool = draft.method === "specific" ? WORKERS.filter((w) => w.id === draft.workerId) : WORKERS;
  return rankWorkers(pool, job, busySlots());
}

export async function submitBooking(draft: BookingDraft, onStage: (s: SubmitStage) => void = () => {}): Promise<SubmitResult> {
  const { userId, profile } = state;
  if (!userId) return { ok: false, reason: "error" };
  onStage({ stage: "finding" });
  const ranked = candidatesFor(draft);
  const specificWorker = draft.method === "specific" && draft.workerId ? workerById(draft.workerId) : undefined;
  const chosen =
    ranked[0] ??
    (specificWorker
      ? {
          worker: specificWorker,
          score: 1,
          distanceKm: distanceKm(specificWorker, draft.address),
          reasons: [],
        }
      : undefined);
  if (!chosen) return { ok: false, reason: "no_worker" };

  onStage({ stage: "request_sent", worker: chosen.worker });
  const candidateIds = (ranked.length ? ranked.map((r) => r.worker.id) : [chosen.worker.id]).slice(0, 20);
  const cat = categoryById(draft.categoryId);

  try {
    const res = await apiRequest<{ job: Record<string, unknown> }>("/api/jobs", {
      method: "POST",
      body: {
        customerName: profile.name || "Customer",
        workerId: chosen.worker.id,
        workerName: chosen.worker.name,
        candidates: candidateIds,
        categoryId: draft.categoryId,
        category: cat.name,
        skill: draft.skill,
        title: draft.skill || cat.name,
        description: draft.description,
        instructions: draft.instructions,
        area: draft.address.label,
        address: draft.address,
        addressLabel: draft.address.label,
        addressLine: draft.address.line,
        lat: draft.address.lat,
        lng: draft.address.lng,
        distanceKm: Math.round(chosen.distanceKm * 10) / 10,
        date: draft.date,
        scheduledAt: `${draft.date} ${draft.slot}`,
        slot: draft.slot,
        method: draft.method,
        estimate: chosen.worker.startingPrice,
      },
    });
    const booking = mapApiBooking(res.job);
    set({ bookings: [booking, ...state.bookings.filter((b) => b.id !== booking.id)] });
    return { ok: true, booking };
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Could not create booking.");
    return { ok: false, reason: "error" };
  }
}

export const bookingById = (id: string) => state.bookings.find((b) => b.id === id);

export async function reissueOtp(id: string): Promise<boolean> {
  if (!state.userId) return false;
  try {
    await apiRequest(`/api/jobs/${encodeURIComponent(id)}/reissue-otp`, { method: "POST" });
    await fetchCustomerState(state.userId);
    return true;
  } catch {
    return fail("Could not get a new code.");
  }
}

export async function cancelBooking(id: string, reason: string): Promise<boolean> {
  if (!state.userId) return false;
  try {
    await apiRequest(`/api/jobs/${encodeURIComponent(id)}/cancel`, { method: "POST", body: { reason } });
    await fetchCustomerState(state.userId);
    return true;
  } catch {
    return fail("Could not cancel the booking.");
  }
}

export async function chooseCash(id: string): Promise<boolean> {
  if (!state.userId) return false;
  try {
    await apiRequest(`/api/jobs/${encodeURIComponent(id)}/cash`, { method: "POST" });
    await fetchCustomerState(state.userId);
    return true;
  } catch {
    return fail("Could not save your payment choice.");
  }
}

export async function addReview(id: string, rating: number, text: string): Promise<boolean> {
  if (!state.userId) return false;
  try {
    await apiRequest(`/api/jobs/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body: { rating, text, authorName: state.profile.name || "Customer" },
    });
    await Promise.all([loadCatalog(), fetchCustomerState(state.userId)]);
    set({});
    return true;
  } catch {
    return fail("Could not save your review.");
  }
}

/* ---------- support & notifications ---------- */

export async function createTicket(t: Pick<SupportTicket, "type" | "subject" | "description"> & { bookingId?: string }): Promise<SupportTicket | null> {
  if (!state.userId) return null;
  try {
    const res = await apiRequest<{ ticket: SupportTicket }>("/api/tickets", { method: "POST", body: t });
    set({ tickets: [res.ticket, ...state.tickets] });
    return res.ticket;
  } catch {
    fail("Could not create the ticket.");
    return null;
  }
}

export async function markAllRead() {
  const { userId, notifications } = state;
  if (!userId) return;
  set({ notifications: notifications.map((n) => ({ ...n, read: true })) });
  void apiRequest("/api/notifications/read-all", { method: "POST" }).catch(() => {});
}
