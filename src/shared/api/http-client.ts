import { useSessionStore } from "../lib/store";

export type ApiError = { code: string; message: string; errors: Record<string, string[]> | unknown[]; status: number };

const baseUrl = () => (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { token, tenantId } = useSessionStore.getState();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  // FormData bodies (file uploads) must keep the browser-generated multipart
  // Content-Type with its boundary — never force JSON on them.
  if (init.body && !(typeof FormData !== "undefined" && init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (tenantId) headers.set("X-Tenant-Id", tenantId);
  const res = await fetch(`${baseUrl()}${path.startsWith("/") ? path : `/${path}`}`, { ...init, headers });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e: ApiError = {
      code: json?.code ?? "HTTP_ERROR",
      message: json?.message ?? res.statusText,
      errors: json?.errors ?? [],
      status: res.status,
    };
    // Preview Mode (SRS 3.2): any write on a non-active tenant comes back as
    // 403 TENANT_NOT_ACTIVE — the global modal listens for this event.
    if (e.status === 403 && e.code === "TENANT_NOT_ACTIVE" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("sml:tenant-not-active"));
    }
    throw e;
  }
  return (json?.data ?? json) as T;
}

/**
 * Like `api` but also returns the envelope `meta` (cursor pagination lives
 * there — e.g. chat messages return next_cursor/prev_cursor in meta).
 */
export async function apiWithMeta<T>(path: string, init: RequestInit = {}): Promise<{ data: T; meta: Record<string, unknown> }> {
  const { token, tenantId } = useSessionStore.getState();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !(typeof FormData !== "undefined" && init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (tenantId) headers.set("X-Tenant-Id", tenantId);
  const res = await fetch(`${baseUrl()}${path.startsWith("/") ? path : `/${path}`}`, { ...init, headers });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e: ApiError = {
      code: json?.code ?? "HTTP_ERROR",
      message: json?.message ?? res.statusText,
      errors: json?.errors ?? [],
      status: res.status,
    };
    if (e.status === 403 && e.code === "TENANT_NOT_ACTIVE" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("sml:tenant-not-active"));
    }
    throw e;
  }
  return { data: (json?.data ?? json) as T, meta: (json?.meta ?? {}) as Record<string, unknown> };
}

export const apiGet = <T>(path: string) => api<T>(path);
export const apiPost = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
/** Multipart POST for file uploads — the FormData body goes through untouched. */
export const apiPostForm = <T>(path: string, form: FormData) => api<T>(path, { method: "POST", body: form });
export const apiPut = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: "PUT", body: body === undefined ? undefined : JSON.stringify(body) });
export const apiPatch = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) });
export const apiDelete = <T>(path: string) => api<T>(path, { method: "DELETE" });
