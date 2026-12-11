import { getFirebaseAuth, isFirebaseConfigured } from "@/integrations/firebase/client";

const ENV_API_URL = (import.meta.env["VITE_API_URL"] as string | undefined)?.trim() || "https://workbee-api.vercel.app";

const CANDIDATE_URLS = [ENV_API_URL.replace(/\/$/, "")];

let resolvedBaseUrl: string | null = null;
let resolvingPromise: Promise<string> | null = null;

async function probeHealth(baseUrl: string, timeoutMs = 5000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function getApiBaseUrl(): Promise<string> {
  if (resolvedBaseUrl) return resolvedBaseUrl;
  resolvingPromise ??= (async () => {
    for (const candidate of CANDIDATE_URLS) {
      if (await probeHealth(candidate)) {
        resolvedBaseUrl = candidate;
        return candidate;
      }
    }
    throw new Error(
      `Cannot reach WorkBee server (${ENV_API_URL}). Check your internet connection and try again.`,
    );
  })().finally(() => {
    resolvingPromise = null;
  });
  return resolvingPromise;
}

export function resetApiBaseUrlCache() {
  resolvedBaseUrl = null;
}

async function getAuthHeader(): Promise<Record<string, string>> {
  if (!isFirebaseConfigured()) return {};
  try {
    const auth = getFirebaseAuth();
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return {};
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean; timeoutMs?: number } = {},
): Promise<T> {
  const baseUrl = await getApiBaseUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 12000);
  try {
    const headers: Record<string, string> = {
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(options.auth !== false ? await getAuthHeader() : {}),
    };
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: controller.signal,
    });
    const text = await res.text();
    const data = text ? (JSON.parse(text) as T & { error?: string }) : ({} as T & { error?: string });
    if (!res.ok) {
      throw new Error(data?.error || `Request failed (${res.status})`);
    }
    return data;
  } catch (err) {
    if (err instanceof Error && (err.name === "AbortError" || err.message.includes("Failed to fetch"))) {
      resolvedBaseUrl = null;
      throw new Error(
        `Cannot reach WorkBee server (${baseUrl}). Check your internet connection and try again.`,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadImageToApi(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read selected image"));
    reader.readAsDataURL(file);
  });
  const res = await apiRequest<{ url: string }>("/api/uploads", {
    method: "POST",
    body: { dataUrl },
    timeoutMs: 15000,
  });
  return res.url;
}
