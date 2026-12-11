import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  clearStoredAdminSession,
  fetchAdminOverview,
  getStoredAdminToken,
  getStoredAdminUser,
  loginAdmin,
  type AdminOverviewData,
  type AdminProfile,
} from "./api";

export interface DateRangeFilter {
  label: string;
  startMs: number | null;
  endMs: number | null;
}

interface AdminContextValue {
  session: AdminProfile | null;
  data: AdminOverviewData | null;
  loading: boolean;
  error: string | null;
  connected: boolean;
  hydrated: boolean;
  lastSyncedAt: number | null;
  dateRange: DateRangeFilter;
  setDateRange: (next: DateRangeFilter) => void;
  inDateRange: (timestampMs: number) => boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  refresh: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function buildPresetRange(label: string): DateRangeFilter {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  if (label === "Today") {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return { label, startMs: start.getTime(), endMs: now + day };
  }
  if (label === "Last 7 days") {
    return { label, startMs: now - 7 * day, endMs: null };
  }
  if (label === "Last 30 days") {
    return { label, startMs: now - 30 * day, endMs: null };
  }
  if (label === "Last 90 days") {
    return { label, startMs: now - 90 * day, endMs: null };
  }
  return { label: "All time", startMs: null, endMs: null };
}

export function AdminProvider({ children }: { children: ReactNode }) {
  // Always start null so SSR HTML and initial client hydration pass match identically (avoids React #418).
  const [session, setSession] = useState<AdminProfile | null>(null);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    label: "Last 30 days",
    startMs: null,
    endMs: null,
  });

  const refresh = useCallback(async () => {
    const token = getStoredAdminToken();
    if (!token) {
      setSession(null);
      setData(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const ov = await fetchAdminOverview();
      setSession(ov.admin);
      setData(ov);
      setLastSyncedAt(Date.now());
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load database overview";
      setError(msg);
      if (!getStoredAdminToken()) {
        setSession(null);
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setHydrated(true);
    setDateRange(buildPresetRange("Last 30 days"));
    const storedUser = getStoredAdminUser();
    const token = getStoredAdminToken();
    if (storedUser && token) {
      setSession(storedUser);
      void refresh();
    }
  }, [refresh]);

  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [session, refresh]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await loginAdmin(email, password);
      setSession(res.admin);
      await refresh();
    },
    [refresh],
  );

  const signOut = useCallback(() => {
    clearStoredAdminSession();
    setSession(null);
    setData(null);
    setError(null);
  }, []);

  const inDateRange = useCallback(
    (timestampMs: number) => {
      if (!Number.isFinite(timestampMs) || timestampMs <= 0) return true;
      if (dateRange.startMs !== null && timestampMs < dateRange.startMs) return false;
      if (dateRange.endMs !== null && timestampMs > dateRange.endMs) return false;
      return true;
    },
    [dateRange],
  );

  return (
    <AdminContext.Provider
      value={{
        session,
        data,
        loading,
        error,
        connected: Boolean(hydrated && session && data),
        hydrated,
        lastSyncedAt,
        dateRange,
        setDateRange,
        inDateRange,
        signIn,
        signOut,
        refresh,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    return {
      session: null,
      data: null,
      loading: false,
      error: null,
      connected: false,
      hydrated: false,
      lastSyncedAt: null,
      dateRange: { label: "Last 30 days", startMs: null, endMs: null },
      setDateRange: () => {},
      inDateRange: () => true,
      signIn: async () => {},
      signOut: () => {},
      refresh: async () => {},
    };
  }
  return ctx;
}

export function formatCurrency(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

export function formatDateTime(ms: number | null | undefined) {
  if (!ms || !Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ms));
}

export function formatShortDate(ms: number | null | undefined) {
  if (!ms || !Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(ms));
}

export function formatBookingStatus(status: string) {
  const map: Record<string, string> = {
    pending: "Pending",
    request_sent: "Request sent",
    accepted: "Accepted",
    on_the_way: "On the way",
    verifying: "Verification pending",
    arrived: "Arrived",
    in_progress: "Work started",
    ongoing: "Work started",
    completed: "Completed",
    cancelled: "Cancelled",
    rejected: "Rejected",
  };
  return map[status] ?? status.replace(/_/g, " ");
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  if (typeof window === "undefined") return;
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
