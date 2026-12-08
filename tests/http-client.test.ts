import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, apiWithMeta, type ApiError } from "@/src/shared/api/http-client";
import { useSessionStore } from "@/src/shared/lib/store";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200, statusText = "OK") {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: () => Promise.resolve(body),
  } as Response;
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_API_URL = "http://api.test/api/v1/";
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  useSessionStore.setState({ token: "tok-123", tenantId: "tenant-9", user: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  useSessionStore.setState({ token: null, tenantId: null, user: null });
});

describe("api() — unified envelope handling", () => {
  it("unwraps { data } from the success envelope", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { id: 7, name: "x" }, meta: {} }));
    await expect(api("/things")).resolves.toEqual({ id: 7, name: "x" });
  });

  it("returns the raw body when there is no envelope", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ pong: true }));
    await expect(api("/ping")).resolves.toEqual({ pong: true });
  });

  it("sends Authorization and X-Tenant-Id headers from the session store", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: null }));
    await api("things");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/things");
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBe("Bearer tok-123");
    expect(headers.get("X-Tenant-Id")).toBe("tenant-9");
    expect(headers.get("Accept")).toBe("application/json");
  });

  it("omits auth headers when logged out", async () => {
    useSessionStore.setState({ token: null, tenantId: null });
    fetchMock.mockResolvedValue(jsonResponse({ data: 1 }));
    await api("/public");
    const headers = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(headers.get("Authorization")).toBeNull();
    expect(headers.get("X-Tenant-Id")).toBeNull();
  });

  it("maps error envelopes to a typed ApiError { code, message, errors, status }", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ code: "VALIDATION_ERROR", message: "Bad input", errors: { name: ["Required"] } }, 422, "Unprocessable Entity"),
    );
    const err = (await api("/things").catch((e: unknown) => e)) as ApiError;
    expect(err).toMatchObject({ code: "VALIDATION_ERROR", message: "Bad input", status: 422 });
    expect(err.errors).toEqual({ name: ["Required"] });
  });

  it("falls back to HTTP_ERROR + statusText for non-envelope errors", async () => {
    fetchMock.mockResolvedValue(jsonResponse(null, 500, "Server Error"));
    const err = (await api("/boom").catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe("HTTP_ERROR");
    expect(err.message).toBe("Server Error");
    expect(err.status).toBe(500);
  });
});

describe("apiWithMeta() — cursor pagination meta", () => {
  it("returns data and meta side by side", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ data: [{ id: "m1" }], meta: { next_cursor: "cur-2", prev_cursor: null } }),
    );
    const res = await apiWithMeta("/conversations/1/messages");
    expect(res.data).toEqual([{ id: "m1" }]);
    expect(res.meta.next_cursor).toBe("cur-2");
  });

  it("defaults meta to an empty object when absent", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [] }));
    const res = await apiWithMeta("/x");
    expect(res.meta).toEqual({});
  });
});
