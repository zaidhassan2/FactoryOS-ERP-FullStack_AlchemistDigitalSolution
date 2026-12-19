import type { ApiErrorBody } from "@/types/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors ?? {};
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function normalizeApiError(status: number, body: unknown): ApiError {
  if (typeof body === "object" && body !== null && "error" in body) {
    const payload = body as ApiErrorBody;
    if (payload.error && typeof payload.error.message === "string") {
      return new ApiError(
        status,
        payload.error.code || "UNKNOWN",
        payload.error.message,
        payload.error.field_errors
      );
    }
  }
  if (status === 401) {
    return new ApiError(401, "UNAUTHENTICATED", "Please sign in again.");
  }
  if (status === 403) {
    return new ApiError(
      403,
      "FORBIDDEN",
      "You do not have access to this action."
    );
  }
  if (status === 429) {
    return new ApiError(
      429,
      "RATE_LIMITED",
      "Too many attempts. Try again in a few minutes."
    );
  }
  if (status >= 500) {
    return new ApiError(
      status,
      "INTERNAL",
      "Something went wrong on our side. Please try again."
    );
  }
  return new ApiError(status, "UNKNOWN", "Request failed. Please try again.");
}

export function getErrorMessage(error: unknown): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

export function getFieldErrors(error: unknown): Record<string, string> {
  return isApiError(error) ? error.fieldErrors : {};
}
