import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { apiRequest, uploadImageToApi } from "@/integrations/api/client";
import {
  getCurrentFirebaseUser,
  isFirebaseConfigured,
  signOutFirebase,
  subscribeFirebaseAuth,
  type FirebaseUserInfo,
} from "@/integrations/firebase/client";
import {
  COMMISSION,
  type Job,
  type JobStatus,
  type Note,
} from "@/lib/demo-data";

export type PortfolioItem = { id: string; src: string; fallback?: string; title: string };

export type PartnerProfile = {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  pin: string;
  profession: string;
  skills: string[];
  experienceYears: string;
  languages: string;
  startingPrice: string;
  serviceRadiusKm: number;
  areas: string;
  locationText: string;
  workingDays: string[];
  startTime: string;
  endTime: string;
  bio: string;
  avatarUrl: string;
  verificationStatus: "in_review" | "verified" | "unverified";
  portfolio: PortfolioItem[];
};

const DEFAULT_PROFILE: PartnerProfile = {
  fullName: "",
  phone: "",
  email: "",
  address: "",
  city: "Bengaluru",
  pin: "",
  profession: "Electrician",
  skills: ["General electrical"],
  experienceYears: "1",
  languages: "English, Hindi",
  startingPrice: "299",
  serviceRadiusKm: 15,
  areas: "",
  locationText: "",
  workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  startTime: "09:00",
  endTime: "19:00",
  bio: "",
  avatarUrl: "",
  verificationStatus: "unverified",
  portfolio: [],
};

const ALL_SLOTS = ["08:00 AM", "10:00 AM", "12:00 PM", "02:00 PM", "04:00 PM", "06:00 PM"];
const SLOT_HOURS: Record<string, number> = {
  "08:00 AM": 8,
  "10:00 AM": 10,
  "12:00 PM": 12,
  "02:00 PM": 14,
  "04:00 PM": 16,
  "06:00 PM": 18,
};
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TOMTOM_KEY = (import.meta.env["VITE_TOMTOM_API_KEY"] as string | undefined) || "pdge2IvUZGNHyUAyq7IqrnsXpEdLQUG0";

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage quota errors */
  }
}

export function professionToCategoryId(profession: string): string {
  const p = profession.trim().toLowerCase();
  if (p.includes("electri")) return "electrician";
  if (p.includes("plumb")) return "plumber";
  if (p.includes("carpent") || p.includes("wood")) return "carpenter";
  if (p.includes("paint")) return "painter";
  if (p.includes("house clean") || p.includes("deep clean")) return "house-cleaning";
  if (p.includes("clean")) return "cleaner";
  if (p.includes("ac") || p.includes("hvac") || p.includes("cool")) return "ac-technician";
  if (p.includes("mechan") || p.includes("auto") || p.includes("bike") || p.includes("car")) return "mechanic";
  if (p.includes("construct") || p.includes("mason") || p.includes("civil")) return "construction";
  if (p.includes("garden") || p.includes("lawn")) return "gardener";
  if (p.includes("appliance") || p.includes("fridge") || p.includes("wash")) return "appliance-repair";
  if (p.includes("deliver") || p.includes("move") || p.includes("shift")) return "delivery-helper";
  return "other";
}

function workingDaysToNums(days: string[]): number[] {
  const nums = days
    .map((d) => DAY_NAMES.indexOf(d))
    .filter((n) => n >= 0 && n <= 6);
  return nums.length ? [...new Set(nums)].sort((a, b) => a - b) : [1, 2, 3, 4, 5, 6];
}

function numsToWorkingDays(days: unknown): string[] {
  if (!Array.isArray(days)) return DEFAULT_PROFILE.workingDays;
  const out = days
    .map((d) => (typeof d === "number" ? DAY_NAMES[d] : typeof d === "string" && DAY_NAMES.includes(d) ? d : undefined))
    .filter((x): x is string => Boolean(x));
  return out.length ? out : DEFAULT_PROFILE.workingDays;
}

function slotsForRange(startTime: string, endTime: string): string[] {
  const startHr = Number(startTime.split(":")[0]) || 8;
  const endHr = Number(endTime.split(":")[0]) || 19;
  const matching = ALL_SLOTS.filter((slot) => {
    const hr = SLOT_HOURS[slot] ?? 12;
    return hr >= startHr - 1 && hr <= endHr;
  });
  return matching.length ? matching : ALL_SLOTS;
}

function splitCsv(raw: string, max: number): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

async function resolveWorkerCoordinates(
  profile: PartnerProfile,
  existingLat?: number,
  existingLng?: number,
): Promise<{ lat: number; lng: number }> {
  const match = profile.locationText.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (match) {
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }
  const areaPart = splitCsv(profile.areas, 1)[0] ?? "";
  const queryText = [areaPart, profile.city, profile.pin].filter(Boolean).join(", ");
  if (queryText && typeof fetch === "function") {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://api.tomtom.com/search/2/geocode/${encodeURIComponent(queryText)}.json?key=${encodeURIComponent(TOMTOM_KEY)}&countrySet=IN&limit=1`,
        { signal: controller.signal },
      ).finally(() => clearTimeout(timer));
      if (res.ok) {
        const json = (await res.json()) as { results?: Array<{ position?: { lat?: number; lon?: number } }> };
        const pos = json.results?.[0]?.position;
        if (typeof pos?.lat === "number" && typeof pos?.lon === "number") {
          return { lat: pos.lat, lng: pos.lon };
        }
      }
    } catch {
      /* fallback below */
    }
  }
  if (typeof existingLat === "number" && typeof existingLng === "number") {
    return { lat: existingLat, lng: existingLng };
  }
  return { lat: 12.9716, lng: 77.5946 };
}

function relativeTime(ts: number | undefined): string {
  if (!ts) return "Just now";
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

function mapApiJob(d: Record<string, unknown>): Job {
  const statusRaw = String(d["status"] ?? "pending");
  const status: JobStatus =
    statusRaw === "finding" || statusRaw === "request_sent" || statusRaw === "pending"
      ? "pending"
      : statusRaw === "accepted" || statusRaw === "preparing" || statusRaw === "on_the_way" || statusRaw === "nearby" || statusRaw === "arrived" || statusRaw === "verifying"
        ? "accepted"
        : statusRaw === "ongoing" || statusRaw === "in_progress"
          ? "ongoing"
          : statusRaw === "completed"
            ? "completed"
            : statusRaw === "cancelled"
              ? "cancelled"
              : "rejected";

  const stepFromStatus =
    typeof d["step"] === "number"
      ? d["step"]
      : statusRaw === "on_the_way" || statusRaw === "nearby"
        ? 1
        : statusRaw === "arrived" || statusRaw === "verifying"
          ? 2
          : statusRaw === "ongoing" || statusRaw === "in_progress"
            ? 4
            : statusRaw === "completed"
              ? 5
              : 0;

  const addrObj = typeof d["address"] === "object" && d["address"] !== null ? (d["address"] as Record<string, unknown>) : null;
  const addressLine = String(d["addressLine"] ?? addrObj?.["line"] ?? d["address"] ?? "");
  const area = String(d["area"] ?? addrObj?.["label"] ?? "Bengaluru");
  const whenParts = [d["date"], d["slot"]].filter((x): x is string => typeof x === "string" && x.length > 0);
  const when = whenParts.length ? whenParts.join(" · ") : String(d["scheduledAt"] ?? "Scheduled");

  return {
    id: String(d["id"] ?? ""),
    code: String(d["code"] ?? ""),
    customer: String(d["customerName"] ?? "Customer"),
    ...(typeof d["customerId"] === "string" ? { customerId: d["customerId"] } : {}),
    ...(typeof d["workerId"] === "string" ? { workerId: d["workerId"] } : {}),
    ...(typeof d["offeredWorkerId"] === "string" ? { offeredWorkerId: d["offeredWorkerId"] } : {}),
    ...(Array.isArray(d["candidates"]) ? { candidates: d["candidates"].map(String) } : {}),
    category: String(d["category"] ?? d["categoryId"] ?? "Service"),
    title: String(d["title"] ?? d["skill"] ?? "Service booking"),
    description: String(d["description"] ?? ""),
    distanceKm: typeof d["distanceKm"] === "number" ? d["distanceKm"] : 0,
    ...(typeof d["lat"] === "number" ? { lat: d["lat"] } : {}),
    ...(typeof d["lng"] === "number" ? { lng: d["lng"] } : {}),
    when,
    amount: Number(d["amount"] ?? d["estimate"] ?? 0),
    area,
    address: addressLine || area,
    instructions: String(d["instructions"] ?? ""),
    status,
    step: stepFromStatus,
    ...(typeof d["rejectReason"] === "string" ? { rejectReason: d["rejectReason"] } : {}),
    ...(typeof d["completionNote"] === "string" ? { completionNote: d["completionNote"] } : {}),
    ...(typeof d["otpAttempts"] === "number" ? { otpAttempts: d["otpAttempts"] } : {}),
    ...(typeof d["otpVerified"] === "boolean" ? { otpVerified: d["otpVerified"] } : {}),
    ...(Array.isArray(d["history"]) ? { history: d["history"] as { status: string; at: number }[] } : {}),
    ...(typeof d["createdAt"] === "number" ? { createdAt: d["createdAt"] } : {}),
    ...(typeof d["updatedAt"] === "number" ? { updatedAt: d["updatedAt"] } : {}),
  };
}

export type SessionLike = { user: { id: string; email?: string } } | null;

type Ctx = {
  online: boolean;
  setOnline: (v: boolean) => void;
  jobs: Job[];
  respond: (id: string, accept: boolean, reason?: string) => Promise<{ ok: boolean; error?: string }>;
  advance: (id: string, to: number, msg?: string, note?: string) => Promise<{ ok: boolean; error?: string }>;
  verify: (id: string, otp: string) => Promise<{ ok: boolean; error?: string }>;
  notes: Note[];
  markAllRead: () => void;
  splashSeen: boolean;
  setSplashSeen: (v: boolean) => void;
  live: boolean;
  session: SessionLike;
  firebaseUser: FirebaseUserInfo | null;
  worker: { full_name: string | null; verification_status: string; is_online: boolean } | null;
  partnerProfile: PartnerProfile;
  savePartnerProfile: (next: Partial<PartnerProfile>) => Promise<void>;
  uploadPartnerImage: (folder: "avatar" | "portfolio", file: File) => Promise<string>;
  syncError: string | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUserInfo | null>(null);
  const [online, setOnlineState] = useState(() => readLocalJson<boolean>("wb-partner-online", true));
  const [splashSeen, setSplashSeen] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [workerDocMeta, setWorkerDocMeta] = useState<Record<string, unknown> | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<PartnerProfile>(() => ({
    ...DEFAULT_PROFILE,
    ...readLocalJson<Partial<PartnerProfile>>("wb-partner-profile", {}),
  }));

  const uid = firebaseUser?.uid ?? null;
  const live = Boolean(uid);
  const session: SessionLike = uid ? { user: { id: uid, ...(firebaseUser?.email ? { email: firebaseUser.email } : {}) } } : null;

  const hydrateFromApiPayload = useCallback(
    (payload: {
      worker: Record<string, unknown>;
      jobs: Array<Record<string, unknown>>;
      notifications: Array<Record<string, unknown>>;
    }) => {
      const w = payload.worker;
      setWorkerDocMeta(w);
      const remoteOnline = typeof w["isOnline"] === "boolean" ? w["isOnline"] : true;
      setOnlineState(remoteOnline);
      writeLocalJson("wb-partner-online", remoteOnline);

      const nextProfile: PartnerProfile = {
        ...DEFAULT_PROFILE,
        fullName: String(w["name"] ?? firebaseUser?.name ?? ""),
        phone: String(w["phone"] ?? ""),
        email: String(w["email"] ?? firebaseUser?.email ?? ""),
        address: String(w["address"] ?? ""),
        city: String(w["city"] ?? "Bengaluru"),
        pin: String(w["pin"] ?? ""),
        profession: String(w["profession"] ?? "Electrician"),
        skills: Array.isArray(w["skills"]) && w["skills"].length ? w["skills"].map(String) : DEFAULT_PROFILE.skills,
        experienceYears: String(w["experienceYears"] ?? "1"),
        languages: Array.isArray(w["languages"]) && w["languages"].length ? w["languages"].map(String).join(", ") : DEFAULT_PROFILE.languages,
        startingPrice: String(w["startingPrice"] ?? "299"),
        serviceRadiusKm: typeof w["serviceRadiusKm"] === "number" ? w["serviceRadiusKm"] : 15,
        areas: Array.isArray(w["areas"]) ? w["areas"].map(String).join(", ") : "",
        locationText: String(w["locationText"] ?? ""),
        workingDays: numsToWorkingDays(w["workingDays"]),
        startTime: String(w["startTime"] ?? "09:00"),
        endTime: String(w["endTime"] ?? "19:00"),
        bio: String(w["about"] ?? ""),
        avatarUrl: String(w["photo"] ?? "") || firebaseUser?.photoUrl || "",
        verificationStatus:
          w["verificationStatus"] === "verified" || w["verificationStatus"] === "in_review"
            ? w["verificationStatus"]
            : "unverified",
        portfolio: Array.isArray(w["portfolio"])
          ? (w["portfolio"] as Array<Record<string, unknown>>).map((p, idx) => ({
              id: String(p["id"] ?? `p-${idx}`),
              src: String(p["image"] ?? p["src"] ?? ""),
              title: String(p["title"] ?? "Work photo"),
            })).filter((p) => p.src.length > 0)
          : [],
      };
      setPartnerProfile(nextProfile);
      writeLocalJson("wb-partner-profile", nextProfile);

      setJobs((payload.jobs ?? []).map(mapApiJob));
      setNotes(
        (payload.notifications ?? []).map((n) => {
          const rawKind = String(n["kind"] ?? "job");
          const kind: Note["kind"] =
            rawKind === "payment" || rawKind === "schedule" || rawKind === "verify" ? rawKind : "job";
          const ts = typeof n["createdAt"] === "number" ? n["createdAt"] : Date.now();
          return {
            id: String(n["id"] ?? ""),
            kind,
            title: String(n["title"] ?? "Update"),
            body: String(n["body"] ?? ""),
            time: relativeTime(ts),
            read: Boolean(n["read"]),
            createdAt: ts,
          };
        }),
      );
      setSyncError(null);
    },
    [firebaseUser?.email, firebaseUser?.name, firebaseUser?.photoUrl],
  );

  const refresh = useCallback(async () => {
    if (!uid) return;
    try {
      const data = await apiRequest<{
        worker: Record<string, unknown>;
        jobs: Array<Record<string, unknown>>;
        notifications: Array<Record<string, unknown>>;
      }>("/api/partner/me");
      hydrateFromApiPayload(data);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    }
  }, [uid, hydrateFromApiPayload]);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let cancelled = false;
    void getCurrentFirebaseUser().then((u) => {
      if (!cancelled) setFirebaseUser(u);
    });
    const unsub = subscribeFirebaseAuth((user) => {
      if (!user) {
        setFirebaseUser(null);
        setJobs([]);
        setNotes([]);
        setWorkerDocMeta(null);
        return;
      }
      setFirebaseUser({
        uid: user.uid,
        email: user.email ?? "",
        name: user.displayName ?? user.email?.split("@")[0] ?? "Partner",
        ...(user.photoURL ? { photoUrl: user.photoURL } : {}),
      });
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!uid) return;
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 4000);
    return () => clearInterval(timer);
  }, [uid, refresh]);

  const setOnline = useCallback(
    (v: boolean) => {
      setOnlineState(v);
      writeLocalJson("wb-partner-online", v);
      if (!uid) return;
      void apiRequest("/api/partner/online", { method: "PATCH", body: { isOnline: v } })
        .then(() => setSyncError(null))
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          setSyncError(msg);
          toast.error(msg);
        });
    },
    [uid],
  );

  const savePartnerProfile = useCallback(
    async (next: Partial<PartnerProfile>) => {
      const merged: PartnerProfile = { ...partnerProfile, ...next };
      setPartnerProfile(merged);
      writeLocalJson("wb-partner-profile", merged);
      if (!uid) {
        toast.info("Sign in to save your profile to WorkBee.");
        return;
      }

      const { lat, lng } = await resolveWorkerCoordinates(
        merged,
        typeof workerDocMeta?.["lat"] === "number" ? workerDocMeta["lat"] : undefined,
        typeof workerDocMeta?.["lng"] === "number" ? workerDocMeta["lng"] : undefined,
      );

      const payload = {
        name: merged.fullName.trim() || firebaseUser?.name || "WorkBee Partner",
        categoryId: professionToCategoryId(merged.profession),
        profession: merged.profession.trim() || "Electrician",
        photo: merged.avatarUrl || firebaseUser?.photoUrl || "",
        verificationStatus: merged.verificationStatus,
        experienceYears: Math.max(0, Math.min(80, Number(merged.experienceYears) || 1)),
        lat,
        lng,
        serviceRadiusKm: Math.max(1, Math.min(500, Number(merged.serviceRadiusKm) || 15)),
        isOnline: online,
        startingPrice: Math.max(0, Number(merged.startingPrice) || 299),
        skills: merged.skills.length ? merged.skills : ["General service"],
        languages: splitCsv(merged.languages, 20),
        areas: splitCsv(merged.areas, 30),
        city: merged.city.trim() || "Bengaluru",
        about: merged.bio.trim(),
        workingDays: workingDaysToNums(merged.workingDays),
        slots: slotsForRange(merged.startTime, merged.endTime),
        startTime: merged.startTime || "09:00",
        endTime: merged.endTime || "19:00",
        portfolio: merged.portfolio.map((item) => ({
          id: item.id,
          title: item.title || "Work photo",
          description: "",
          image: item.src,
        })),
        phone: merged.phone.trim(),
        email: merged.email.trim() || firebaseUser?.email || "",
        address: merged.address.trim(),
        pin: merged.pin.trim(),
        locationText: merged.locationText.trim(),
      };

      const res = await apiRequest<{ worker: Record<string, unknown> }>("/api/partner/me", {
        method: "PUT",
        body: payload,
      });
      setWorkerDocMeta(res.worker);
      setSyncError(null);
    },
    [partnerProfile, uid, workerDocMeta, firebaseUser, online],
  );

  const uploadPartnerImage = useCallback(
    async (_folder: "avatar" | "portfolio", file: File): Promise<string> => {
      if (!uid) throw new Error("Sign in before uploading photos.");
      return uploadImageToApi(file);
    },
    [uid],
  );

  const respond = useCallback(
    async (id: string, accept: boolean, reason?: string): Promise<{ ok: boolean; error?: string }> => {
      if (!uid) return { ok: false, error: "Sign in first" };
      try {
        await apiRequest(`/api/jobs/${encodeURIComponent(id)}/respond`, {
          method: "POST",
          body: { accept, reason, workerName: partnerProfile.fullName.trim() || firebaseUser?.name || "WorkBee Partner" },
        });
        await refresh();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Could not update job" };
      }
    },
    [uid, partnerProfile.fullName, firebaseUser?.name, refresh],
  );

  const advance = useCallback(
    async (id: string, to: number, msg?: string, note?: string): Promise<{ ok: boolean; error?: string }> => {
      if (!uid) return { ok: false, error: "Sign in first" };
      try {
        await apiRequest(`/api/jobs/${encodeURIComponent(id)}/advance`, {
          method: "POST",
          body: { to, msg, note },
        });
        await refresh();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Could not advance job" };
      }
    },
    [uid, refresh],
  );

  const verify = useCallback(
    async (id: string, otp: string): Promise<{ ok: boolean; error?: string }> => {
      if (!uid) return { ok: false, error: "Sign in first" };
      try {
        const res = await apiRequest<{ ok: boolean; error?: string }>(`/api/jobs/${encodeURIComponent(id)}/verify-otp`, {
          method: "POST",
          body: { otp: otp.trim() },
        });
        if (res.ok) await refresh();
        return res;
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Verification failed" };
      }
    },
    [uid, refresh],
  );

  const markAllRead = useCallback(() => {
    setNotes((n) => n.map((x) => ({ ...x, read: true })));
    if (!uid) return;
    void apiRequest("/api/notifications/read-all", { method: "POST" }).catch(() => {});
  }, [uid]);

  const signOut = useCallback(async () => {
    await signOutFirebase();
    setFirebaseUser(null);
    setJobs([]);
    setNotes([]);
    setWorkerDocMeta(null);
  }, []);

  const worker = uid
    ? {
        full_name: (workerDocMeta?.["name"] as string | undefined) ?? partnerProfile.fullName ?? null,
        verification_status: (workerDocMeta?.["verificationStatus"] as string | undefined) ?? partnerProfile.verificationStatus,
        is_online: online,
      }
    : null;

  return (
    <StoreContext.Provider
      value={{
        online,
        setOnline,
        jobs,
        respond,
        advance,
        verify,
        notes,
        markAllRead,
        splashSeen,
        setSplashSeen,
        live,
        session,
        firebaseUser,
        worker,
        partnerProfile,
        savePartnerProfile,
        uploadPartnerImage,
        syncError,
        refresh,
        signOut,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore outside provider");
  return s;
}

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export { COMMISSION };
