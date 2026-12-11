export type JobStatus = "pending" | "accepted" | "ongoing" | "completed" | "cancelled" | "rejected";

export const STEPS = [
  "Accepted",
  "On the way",
  "Arrived",
  "OTP verified",
  "Work started",
  "Completed",
] as const;

export type Job = {
  id: string;
  code: string;
  customer: string;
  customerId?: string;
  workerId?: string;
  offeredWorkerId?: string;
  candidates?: string[];
  category: string;
  title: string;
  description: string;
  distanceKm: number;
  lat?: number;
  lng?: number;
  when: string;
  amount: number;
  area: string;
  address: string;
  instructions: string;
  status: JobStatus;
  step: number; // index into STEPS when accepted/ongoing/completed
  rejectReason?: string;
  completionNote?: string;
  otpHash?: string | null;
  otpIssuedAt?: number | null;
  otpAttempts?: number;
  otpVerified?: boolean;
  history?: { status: string; at: number }[];
  createdAt?: number;
  updatedAt?: number;
};

export const COMMISSION = 0.1;

export type Note = {
  id: string;
  kind: "job" | "payment" | "schedule" | "verify";
  title: string;
  body: string;
  time: string;
  read: boolean;
  createdAt?: number;
};

export type WeeklyBar = { d: string; v: number };

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Computes Mon-Sun net earnings totals from real completed jobs in the last 7 days. */
export function computeWeeklyEarnings(jobs: Job[]): WeeklyBar[] {
  const buckets = WEEK_DAYS.map((d) => ({ d, v: 0 }));
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  for (const j of jobs) {
    if (j.status !== "completed") continue;
    const ts = j.updatedAt ?? j.createdAt ?? now;
    if (now - ts > weekMs) continue;
    const jsDay = new Date(ts).getDay(); // 0=Sun..6=Sat
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    const bucket = buckets[idx];
    if (bucket) {
      bucket.v += Math.round(j.amount * (1 - COMMISSION));
    }
  }
  return buckets;
}
