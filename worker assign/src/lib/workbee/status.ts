import type { BookingStatus } from "./types";

/** The ten tracking stages, in order. */
export const TRACK_STAGES: { status: BookingStatus; label: string; hint: string }[] = [
  { status: "finding", label: "Finding worker", hint: "Looking for the best match" },
  { status: "request_sent", label: "Request sent", hint: "Waiting for a reply" },
  { status: "accepted", label: "Worker accepted", hint: "Your booking is confirmed" },
  { status: "preparing", label: "Preparing", hint: "Getting tools ready" },
  { status: "on_the_way", label: "On the way", hint: "Heading to your address" },
  { status: "nearby", label: "Nearby", hint: "Almost at your door" },
  { status: "arrived", label: "Arrived", hint: "At your address" },
  { status: "verifying", label: "Arrival verification", hint: "Share your code at the door" },
  { status: "in_progress", label: "Work started", hint: "Work is under way" },
  { status: "completed", label: "Work completed", hint: "All done" },
];

export const STATUS_LABEL: Record<BookingStatus, string> = {
  finding: "Finding worker",
  request_sent: "Request sent",
  accepted: "Confirmed",
  preparing: "Preparing",
  on_the_way: "On the way",
  nearby: "Nearby",
  arrived: "Arrived",
  verifying: "Verify arrival",
  in_progress: "Work in progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export type BookingTab = "upcoming" | "ongoing" | "completed" | "cancelled";

export function tabOf(status: BookingStatus): BookingTab {
  if (status === "completed") return "completed";
  if (status === "cancelled") return "cancelled";
  if (["finding", "request_sent", "accepted", "preparing"].includes(status)) return "upcoming";
  return "ongoing";
}

export function stageIndex(status: BookingStatus): number {
  return TRACK_STAGES.findIndex((s) => s.status === status);
}

/** The status a booking moves to next, or null when it cannot move on by itself. */
export function nextStatus(status: BookingStatus): BookingStatus | null {
  // Work cannot start from "verifying" without a correct arrival code.
  if (status === "verifying" || status === "completed" || status === "cancelled") return null;
  const i = stageIndex(status);
  return TRACK_STAGES[i + 1]?.status ?? null;
}

export const canCancel = (status: BookingStatus) =>
  !["in_progress", "completed", "cancelled"].includes(status);
