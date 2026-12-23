const SENSITIVE_KEY_PATTERN =
  /(password|passcode|token|secret|csrf|authorization|cookie|api[_-]?key)/i;

export const REDACTED_VALUE = "[REDACTED]";

function redactUnknown(value: unknown, depth: number): unknown {
  if (depth > 12) return "[TRUNCATED]";
  if (Array.isArray(value)) {
    return value.map((item) => redactUnknown(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      result[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? REDACTED_VALUE
        : redactUnknown(child, depth + 1);
    }
    return result;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value === null || value === undefined) return null;
  return String(value);
}

/** Defensive redaction used by both the mock API and UI audit views. */
export function redactDetails(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return redactUnknown(value, 0) as Record<string, unknown>;
  }
  if (value === null || value === undefined) return {};
  return { value: redactUnknown(value, 0) };
}

export function redactStringMap(value: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    result[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED_VALUE : child;
  }
  return result;
}
