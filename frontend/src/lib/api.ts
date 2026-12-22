"use client";

import { toast } from "sonner";
import { API_URL, IS_MOCK_MODE } from "@/lib/env";
import { ApiError, normalizeApiError } from "@/lib/api-error";
import { ENDPOINTS } from "@/lib/endpoints";
import { getFieldErrors } from "@/lib/api-error";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRequestOptions {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  skipAuthRedirect?: boolean;
  skipCsrf?: boolean;
}

const MUTATING_METHODS: readonly HttpMethod[] = ["POST", "PUT", "PATCH", "DELETE"];

let csrfToken: string | null = null;
let redirecting = false;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

function buildQueryString(query?: ApiRequestOptions["query"]): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

function redirectTo(path: string): void {
  if (typeof window === "undefined") return;
  if (redirecting) return;
  redirecting = true;
  window.location.assign(path);
}

function handleErrorStatus(error: ApiError, skipAuthRedirect: boolean, method: HttpMethod): void {
  if (typeof window === "undefined") return;
  const isLoginPage = window.location.pathname === "/login";
  if (error.status === 401) {
    if (skipAuthRedirect || isLoginPage) return;
    toast.error("Your session expired. Please sign in again.");
    redirectTo("/login?reason=expired");
    return;
  }
  if (error.status === 403 && error.code !== "CSRF_INVALID") {
    if (skipAuthRedirect || isLoginPage) return;
    if (method === "GET") {
      redirectTo("/forbidden");
    } else {
      toast.error(error.message || "You do not have permission to perform this action.");
    }
  }
}

async function ensureCsrfToken(): Promise<void> {
  if (csrfToken) return;
  const data = await executeRequest<{ csrf_token: string }>("GET", ENDPOINTS.auth.csrf, {
    skipAuthRedirect: true,
    skipCsrf: true,
  });
  if (data.csrf_token) setCsrfToken(data.csrf_token);
}

async function executeRequest<T>(
  method: HttpMethod,
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const queryString = buildQueryString(options.query);

  if (IS_MOCK_MODE && process.env.NODE_ENV === "development") {
    const { handleMockRequest } = await import("@/mocks/handler");
    const result = await handleMockRequest({
      method,
      path,
      query: options.query,
      body: options.body,
      csrfHeader: csrfToken,
    });
    if (result.status >= 400) {
      throw normalizeApiError(result.status, result.body);
    }
    if (result.status === 204) {
      return undefined as T;
    }
    if (
      result.status < 300 &&
      typeof result.body === "object" &&
      result.body !== null &&
      "csrf_token" in result.body &&
      typeof (result.body as { csrf_token: unknown }).csrf_token === "string"
    ) {
      setCsrfToken((result.body as { csrf_token: string }).csrf_token);
    }
    return result.body as T;
  }

  const url = `${API_URL.replace(/\/$/, "")}${path}${queryString}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (MUTATING_METHODS.includes(method) && csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the server. Check your connection and try again.",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload: unknown = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    throw normalizeApiError(response.status, payload);
  }

  if (
    typeof payload === "object" &&
    payload !== null &&
    "csrf_token" in payload &&
    typeof (payload as { csrf_token: unknown }).csrf_token === "string"
  ) {
    setCsrfToken((payload as { csrf_token: string }).csrf_token);
  }

  return payload as T;
}

export async function apiRequest<T>(
  method: HttpMethod,
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const isMutation = MUTATING_METHODS.includes(method);
  let attemptedCsrfRetry = false;

  for (;;) {
    try {
      if (isMutation && !options.skipCsrf) {
        await ensureCsrfToken();
      }
      return await executeRequest<T>(method, path, options);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (isMutation && error.code === "CSRF_INVALID" && !attemptedCsrfRetry && !options.skipCsrf) {
        attemptedCsrfRetry = true;
        setCsrfToken(null);
        continue;
      }
      handleErrorStatus(error, Boolean(options.skipAuthRedirect), method);
      throw error;
    }
  }
}

export function applyServerFieldErrors(
  error: unknown,
  setError: (field: string, message: string) => void,
): boolean {
  const fieldErrors = getFieldErrors(error);
  const entries = Object.entries(fieldErrors);
  for (const [field, message] of entries) {
    setError(field, message);
  }
  return entries.length > 0;
}
