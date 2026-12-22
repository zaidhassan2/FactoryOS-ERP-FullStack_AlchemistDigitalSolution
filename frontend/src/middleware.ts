import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { IS_MOCK_MODE } from "@/lib/env";
import {
  canAccessRoute,
  getHomeRoute,
  isKnownRoute,
  isPublicRoute,
  normalizePathname,
  ROLE_KEYS,
} from "@/lib/rbac";
import type { RoleKey } from "@/types/domain";
import { MOCK_SESSION_COOKIE, REAL_SESSION_COOKIE } from "@/lib/session";
import { verifyMockSession } from "@/lib/sessionToken";

interface VerifiedSession {
  role: RoleKey;
  mustChangePassword: boolean;
}

function isRoleKey(value: unknown): value is RoleKey {
  return typeof value === "string" && (ROLE_KEYS as readonly string[]).includes(value);
}

async function getVerifiedSession(
  request: NextRequest,
): Promise<VerifiedSession | "unavailable" | null> {
  if (IS_MOCK_MODE) {
    const token = request.cookies.get(MOCK_SESSION_COOKIE)?.value ?? null;
    const payload = await verifyMockSession(token);
    if (!payload) return null;
    return {
      role: payload.role,
      mustChangePassword: payload.mcp,
    };
  }

  const sessionCookie = request.cookies.get(REAL_SESSION_COOKIE)?.value;
  if (!sessionCookie) return null;

  const backendUrl = process.env.BACKEND_URL ?? "http://localhost:4000";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${backendUrl.replace(/\/$/, "")}/auth/session`, {
      method: "GET",
      headers: {
        cookie: request.headers.get("cookie") ?? "",
        accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (typeof data !== "object" || data === null || !("user" in data)) {
      return null;
    }
    const user = (data as { user?: Record<string, unknown> }).user;
    if (!user || !isRoleKey(user.role)) return null;
    return {
      role: user.role,
      mustChangePassword: user.must_change_password === true,
    };
  } catch (error) {
    clearTimeout(timeout);
    if (error instanceof DOMException && error.name === "AbortError") {
      return "unavailable";
    }
    return "unavailable";
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const normalized = normalizePathname(pathname);

  if (isPublicRoute(normalized)) {
    return NextResponse.next();
  }

  if (!isKnownRoute(normalized)) {
    return NextResponse.next();
  }

  const session = await getVerifiedSession(request);
  if (session === "unavailable") {
    return new NextResponse(
      "<!DOCTYPE html><html><head><title>Service temporarily unavailable</title></head><body><h1>Service temporarily unavailable</h1><p>Please try again in a few moments.</p></body></html>",
      { status: 503, headers: { "Content-Type": "text/html" } },
    );
  }
  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (normalized === "/dashboard") {
    return NextResponse.redirect(new URL(getHomeRoute(session.role), request.url));
  }

  if (session.mustChangePassword && normalized !== "/account") {
    return NextResponse.redirect(new URL("/account?force=1", request.url));
  }

  if (!canAccessRoute(session.role, normalized)) {
    return NextResponse.redirect(new URL("/forbidden", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|models/|.*\\..*).*)"],
};
