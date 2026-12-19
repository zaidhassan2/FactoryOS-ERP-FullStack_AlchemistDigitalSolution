export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const IS_PRODUCTION = process.env.NODE_ENV === "production";

/**
 * Mock mode is only ever active in non-production builds when explicitly
 * enabled. Production builds already fail in next.config.ts if this is set.
 */
export const IS_MOCK_MODE =
  process.env.NEXT_PUBLIC_USE_MOCKS === "true" && !IS_PRODUCTION;

export const DEFAULT_TIME_ZONE = "Asia/Karachi";
