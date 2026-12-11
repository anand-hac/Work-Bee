const DEFAULT_API_URL = "https://workbee-api.vercel.app";

export const API_BASE_URL = (
  (import.meta.env["VITE_API_URL"] as string | undefined)?.trim() || DEFAULT_API_URL
).replace(/\/$/, "");

const TOKEN_KEY = "workbee_admin_token";
const ADMIN_KEY = "workbee_admin_user";

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  lastActiveAt?: number | null;
}

export interface AdminWorker {
  id: string;
  name: string;
  categoryId: string;
  profession: string;
  photo: string;
  verified: boolean;
  verificationStatus: string;
  verificationNote: string;
  accountStatus: string;
  rating: number;
  reviewCount: number;
  experienceYears: number;
  completedJobs: number;
  jobsReceived: number;
  jobsAccepted: number;
  jobsCancelled: number;
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  isOnline: boolean;
  availableNow: boolean;
  startingPrice: number;
  skills: string[];
  languages: string[];
  areas: string[];
  city: string;
  about: string;
  workingDays: number[];
  slots: string[];
  startTime: string;
  endTime: string;
  reliability: number;
  phone: string;
  email: string;
  address: string;
  pin: string;
  locationText: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  language: string;
  location: { area?: string; addressLine?: string; lat?: number; lng?: number } | null;
  accountStatus: string;
  totalBookings: number;
  completedBookings: number;
  createdAt: number;
  updatedAt: number;
}

export interface AdminBooking {
  id: string;
  code: string;
  customerId: string;
  customerName: string;
  workerId: string;
  workerName: string;
  offeredWorkerId: string | null;
  categoryId: string;
  category: string;
  skill: string;
  title: string;
  description: string;
  area: string;
  addressLabel: string;
  addressLine: string;
  lat: number;
  lng: number;
  distanceKm: number;
  date: string;
  scheduledAt: string;
  slot: string;
  method: string;
  status: string;
  step: number;
  estimate: number;
  amount: number;
  paymentStatus: string;
  paymentMethod: string | null;
  paidAt: number | null;
  cancelReason?: string;
  rejectReason?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminReview {
  id: string;
  jobId: string;
  workerId: string;
  workerName: string;
  customerId: string;
  authorName: string;
  rating: number;
  body: string;
  status: string;
  moderationReason: string;
  createdAt: number;
}

export interface AdminTicket {
  id: string;
  userId: string;
  userName: string;
  userKind: string;
  type: string;
  subject: string;
  description: string;
  bookingId?: string;
  status: string;
  priority: string;
  assignedAgent: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminCategory {
  id: string;
  name: string;
  skills: string[];
  startingPrice: number;
  image: string;
  active: boolean;
  workerCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface AdminAnnouncement {
  id: string;
  title: string;
  message: string;
  audience: string;
  scheduledFor: string;
  status: string;
  deliveredCount: number;
  createdBy: string;
  createdAt: number;
}

export interface AdminAccountRow {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  lastActiveAt: number | null;
  createdAt: number;
}

export interface AdminAuditLog {
  id: string;
  actor: string;
  action: string;
  recordType: string;
  recordId: string;
  previousValue: string;
  newValue: string;
  createdAt: number;
}

export interface AdminSettings {
  matchingWeights: {
    skills: number;
    distance: number;
    availability: number;
    rating: number;
    experience: number;
    reliability: number;
  };
  assignmentControls: {
    requestTimeoutSec: number;
    retryLimit: number;
    enforceServiceRadius: boolean;
    preventDoubleBooking: boolean;
    requireVerifiedForAutoMatch: boolean;
  };
  platformFeePercent: number;
}

export interface AdminOverviewData {
  admin: AdminProfile;
  workers: AdminWorker[];
  customers: AdminCustomer[];
  bookings: AdminBooking[];
  reviews: AdminReview[];
  tickets: AdminTicket[];
  categories: AdminCategory[];
  announcements: AdminAnnouncement[];
  admins: AdminAccountRow[];
  auditLogs: AdminAuditLog[];
  settings: AdminSettings;
}

export function getStoredAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredAdminUser(): AdminProfile | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(ADMIN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminProfile;
  } catch {
    return null;
  }
}

export function setStoredAdminSession(token: string, admin: AdminProfile) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
}

export function clearStoredAdminSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(ADMIN_KEY);
}

async function adminRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const token = options.auth === false ? null : getStoredAdminToken();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await res.text();
  const parsed = text ? (JSON.parse(text) as T & { error?: string }) : ({} as T & { error?: string });
  if (!res.ok) {
    if (res.status === 401 && options.auth !== false) {
      clearStoredAdminSession();
    }
    throw new Error(parsed?.error || `Request failed (${res.status})`);
  }
  return parsed;
}

export async function loginAdmin(email: string, password: string) {
  const res = await adminRequest<{ token: string; admin: AdminProfile }>("/api/admin/login", {
    method: "POST",
    body: { email, password },
    auth: false,
  });
  setStoredAdminSession(res.token, res.admin);
  return res;
}

export function fetchAdminOverview() {
  return adminRequest<AdminOverviewData>("/api/admin/overview");
}

export function verifyWorker(workerId: string, status: string, note = "") {
  return adminRequest<{ ok: boolean }>(`/api/admin/workers/${encodeURIComponent(workerId)}/verify`, {
    method: "POST",
    body: { status, note },
  });
}

export function updateWorkerStatus(workerId: string, payload: { accountStatus?: string; isOnline?: boolean }) {
  return adminRequest<{ ok: boolean }>(`/api/admin/workers/${encodeURIComponent(workerId)}/status`, {
    method: "POST",
    body: payload,
  });
}

export function updateCustomerStatus(customerId: string, accountStatus: string) {
  return adminRequest<{ ok: boolean }>(`/api/admin/customers/${encodeURIComponent(customerId)}/status`, {
    method: "POST",
    body: { accountStatus },
  });
}

export function assignJobWorker(jobId: string, workerId: string, autoAccept = false) {
  return adminRequest<{ ok: boolean }>(`/api/admin/jobs/${encodeURIComponent(jobId)}/assign`, {
    method: "POST",
    body: { workerId, autoAccept },
  });
}

export function updateJobStatus(jobId: string, status: string, reason = "") {
  return adminRequest<{ ok: boolean }>(`/api/admin/jobs/${encodeURIComponent(jobId)}/status`, {
    method: "POST",
    body: { status, reason },
  });
}

export function upsertCategory(payload: {
  id?: string;
  name: string;
  skills: string;
  startingPrice: number;
  image?: string;
}) {
  return adminRequest<{ ok: boolean; id: string }>("/api/admin/categories", {
    method: "POST",
    body: payload,
  });
}

export function toggleCategoryStatus(id: string, active: boolean, startingPrice?: number) {
  return adminRequest<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { active, ...(startingPrice !== undefined ? { startingPrice } : {}) },
  });
}

export function sendAnnouncement(payload: {
  title: string;
  message: string;
  audience: string;
  scheduledFor?: string;
}) {
  return adminRequest<{ ok: boolean; id: string; deliveredCount: number }>("/api/admin/announcements", {
    method: "POST",
    body: payload,
  });
}

export function updateSupportTicket(
  id: string,
  payload: { status?: string; priority?: string; assignedAgent?: string },
) {
  return adminRequest<{ ok: boolean }>(`/api/admin/tickets/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: payload,
  });
}

export function moderateReview(id: string, status: string, reason = "") {
  return adminRequest<{ ok: boolean }>(`/api/admin/reviews/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { status, reason },
  });
}

export function savePlatformSetting(key: string, value: unknown) {
  return adminRequest<{ ok: boolean }>("/api/admin/settings", {
    method: "PUT",
    body: { key, value },
  });
}

export function changeAdminPassword(currentPassword: string, newPassword: string) {
  return adminRequest<{ ok: boolean }>("/api/admin/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}

export function upsertAdminAccount(payload: { name: string; email: string; role: string; password?: string }) {
  return adminRequest<{ ok: boolean }>("/api/admin/admins", {
    method: "POST",
    body: payload,
  });
}
