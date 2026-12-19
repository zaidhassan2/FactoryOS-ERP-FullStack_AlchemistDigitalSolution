export const MOCK_SESSION_COOKIE = "factoryos_mock_session";
export const REAL_SESSION_COOKIE = "factoryos_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export function readCookie(cookieHeader: string | null | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator);
    if (key === name) {
      return decodeURIComponent(trimmed.slice(separator + 1));
    }
  }
  return null;
}
