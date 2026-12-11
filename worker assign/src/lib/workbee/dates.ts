export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function prettyDay(key: string, now: Date = new Date()): string {
  if (key === dayKey(now)) return "Today";
  if (key === dayKey(addDays(now, 1))) return "Tomorrow";
  return parseDay(key).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export function prettyTime(at: number): string {
  return new Date(at).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 12) return "Good Morning!";
  if (h < 17) return "Good Afternoon!";
  return "Good Evening!";
}

/** Hour of day (0–23) for a slot label such as "02:00 PM". */
export function slotHour(slot: string): number {
  const h = Number(slot.slice(0, 2)) % 12;
  return slot.endsWith("PM") ? h + 12 : h;
}

/** True when the slot on that day has already started. */
export function slotPassed(date: string, slot: string, now: Date = new Date()): boolean {
  return date === dayKey(now) && slotHour(slot) <= now.getHours();
}

/** "3 days ago" style label for a past moment. */
export function ago(at: number, now: number = Date.now()): string {
  const days = Math.floor((now - at) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${days < 14 ? "" : "s"} ago`;
  return `${Math.floor(days / 30)} month${days < 60 ? "" : "s"} ago`;
}
