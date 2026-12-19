import type { RoleKey } from "@/types/domain";
import { ROLE_KEYS } from "@/lib/rbac";

/**
 * Development-only mock session token. The real backend issues an opaque
 * httpOnly cookie; this signed token exists solely so the dev middleware and
 * mock adapter can agree on a session without any server process.
 */
const MOCK_SESSION_KEY = "factoryos-development-mock-session-signing-key";

export interface MockSessionPayload {
  sub: string;
  role: RoleKey;
  exp: number;
  mcp: boolean;
}

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const padded = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getSigningKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(MOCK_SESSION_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signMockSession(
  payload: MockSessionPayload
): Promise<string> {
  const payloadBytes = encoder.encode(JSON.stringify(payload));
  const encodedPayload = toBase64Url(payloadBytes);
  const key = await getSigningKey();
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(encodedPayload)
  );
  return `${encodedPayload}.${toBase64Url(new Uint8Array(signature))}`;
}

function isRoleKey(value: unknown): value is RoleKey {
  return (
    typeof value === "string" &&
    (ROLE_KEYS as readonly string[]).includes(value)
  );
}

export async function verifyMockSession(
  token: string | null
): Promise<MockSessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, encodedSignature] = parts;
  try {
    const key = await getSigningKey();
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      fromBase64Url(encodedSignature),
      encoder.encode(encodedPayload)
    );
    if (!valid) return null;
    const decoded = new TextDecoder().decode(fromBase64Url(encodedPayload));
    const parsed: unknown = JSON.parse(decoded);
    if (typeof parsed !== "object" || parsed === null) return null;
    const candidate = parsed as Record<string, unknown>;
    const sub = candidate.sub;
    const role = candidate.role;
    const exp = candidate.exp;
    const mcp = candidate.mcp;
    if (typeof sub !== "string") return null;
    if (!isRoleKey(role)) return null;
    if (typeof exp !== "number") return null;
    if (typeof mcp !== "boolean") return null;
    if (exp <= Math.floor(Date.now() / 1000)) return null;
    return { sub, role, exp, mcp };
  } catch {
    return null;
  }
}
