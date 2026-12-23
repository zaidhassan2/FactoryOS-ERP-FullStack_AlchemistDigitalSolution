import type { RoleKey, User } from "@/types/domain";
import type { SessionUser } from "@/types/api";
import type { MockDatabase, MockHandlerRequest, MockHandlerResponse } from "@/mocks/types";
import { loadMockDatabase, resetMockDatabase, saveMockDatabase } from "@/mocks/store";
import { handleFeatureRequest } from "@/mocks/features";
import { handleAdminRequest, isAdminRoute } from "@/mocks/admin";
import { MOCK_PASSWORD } from "@/mocks/seed";
import { mockPasswordDigest } from "@/mocks/password";
import { loginSchema, passwordChangePayloadSchema } from "@/lib/validation/auth";
import { getHomeRoute, ROLE_KEYS, ROLE_LABELS } from "@/lib/rbac";
import { MOCK_SESSION_COOKIE, readCookie, SESSION_MAX_AGE_SECONDS } from "@/lib/session";
import { signMockSession, verifyMockSession } from "@/lib/sessionToken";
import type { MockSessionPayload } from "@/lib/sessionToken";

export type { MockHandlerRequest, MockHandlerResponse } from "@/mocks/types";

const DEMO_ROLES: readonly RoleKey[] = [
  "admin",
  "plant_manager",
  "dept_head",
  "supervisor",
  "qc_inspector",
  "inventory_manager",
  "worker",
];

let csrfToken: string | null = null;

function ensureCsrfToken(): string {
  if (!csrfToken) {
    csrfToken = `mock-csrf-${crypto.randomUUID()}`;
  }
  return csrfToken;
}

function ok(body: unknown, status = 200): MockHandlerResponse {
  return { status, body };
}

function fail(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>,
): MockHandlerResponse {
  return {
    status,
    body: {
      error: {
        code,
        message,
        field_errors: fieldErrors,
      },
    },
  };
}

function zonedFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

function setCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(
    value,
  )}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

function clearCookie(name: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

async function issueSessionCookie(user: User): Promise<void> {
  const payload: MockSessionPayload = {
    sub: user.id,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
    mcp: user.must_change_password,
  };
  const token = await signMockSession(payload);
  setCookie(MOCK_SESSION_COOKIE, token, SESSION_MAX_AGE_SECONDS);
}

function toSessionUser(db: MockDatabase, user: User): SessionUser {
  const department = user.department_id
    ? db.departments.find((item) => item.id === user.department_id)
    : undefined;
  const line = user.line_id
    ? db.production_lines.find((item) => item.id === user.line_id)
    : undefined;
  const supervisor = user.supervisor_id
    ? db.users.find((item) => item.id === user.supervisor_id)
    : undefined;
  return {
    ...user,
    department_name: department?.name ?? null,
    line_name: line?.name ?? null,
    supervisor_name: supervisor?.full_name ?? null,
    avatar_src: null,
    home_route: getHomeRoute(user.role),
  };
}

async function getPayload(): Promise<MockSessionPayload | null> {
  if (typeof document === "undefined") return null;
  const raw = readCookie(document.cookie, MOCK_SESSION_COOKIE);
  return verifyMockSession(raw);
}

async function getAuthenticated(
  db: MockDatabase,
): Promise<{ user: User; payload: MockSessionPayload } | null> {
  const payload = await getPayload();
  if (!payload) return null;
  const user = db.users.find((item) => item.id === payload.sub);
  if (!user || !user.is_active) return null;
  if (user.role !== payload.role) return null;
  if (user.must_change_password !== payload.mcp) return null;
  return { user, payload };
}

function findUserByEmail(db: MockDatabase, email: string): User | undefined {
  const target = email.trim().toLowerCase();
  return db.users.find((user) => user.email.toLowerCase() === target);
}

function bodyRecord(body: unknown): Record<string, unknown> {
  if (typeof body === "object" && body !== null) {
    return body as Record<string, unknown>;
  }
  return {};
}

export async function handleMockRequest(request: MockHandlerRequest): Promise<MockHandlerResponse> {
  const method = request.method.toUpperCase();
  const path = request.path;

  if (method !== "GET" && request.csrfHeader !== csrfToken) {
    return fail(
      403,
      "CSRF_INVALID",
      "Your security token is missing or invalid. Refresh and try again.",
    );
  }

  if (method === "GET" && path === "/auth/csrf") {
    return ok({ csrf_token: ensureCsrfToken() });
  }

  if (method === "GET" && path === "/dev/mock/accounts") {
    const db = loadMockDatabase();
    const accounts = DEMO_ROLES.flatMap((role) => {
      const user = db.users.find((item) => item.is_active && item.role === role);
      if (!user) return [];
      return [
        {
          role,
          label: ROLE_LABELS[role],
          full_name: user.full_name,
          email: user.email,
          password: MOCK_PASSWORD,
        },
      ];
    });
    return ok({ accounts, total_users: db.users.length });
  }

  if (method === "POST" && path === "/auth/login") {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return fail(
        422,
        "VALIDATION_ERROR",
        "Enter a valid email and password.",
        zonedFieldErrors(parsed.error.issues),
      );
    }
    const db = loadMockDatabase();
    const user = findUserByEmail(db, parsed.data.email);
    const storedPassword = user ? db.passwords[user.id] : undefined;
    if (!user || !user.is_active || storedPassword !== mockPasswordDigest(parsed.data.password)) {
      if (!Array.isArray(db.failed_login_attempts)) db.failed_login_attempts = [];
      db.failed_login_attempts.push({
        id: crypto.randomUUID(),
        email: parsed.data.email,
        attempted_at: new Date().toISOString(),
      });
      if (db.failed_login_attempts.length > 200) {
        db.failed_login_attempts.splice(0, db.failed_login_attempts.length - 200);
      }
      saveMockDatabase(db);
      return fail(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }
    user.last_login_at = new Date().toISOString();
    saveMockDatabase(db);
    await issueSessionCookie(user);
    return ok({ user: toSessionUser(db, user) });
  }

  if (method === "POST" && path === "/auth/logout") {
    clearCookie(MOCK_SESSION_COOKIE);
    return ok(null, 204);
  }

  if (method === "GET" && path === "/auth/session") {
    const db = loadMockDatabase();
    const auth = await getAuthenticated(db);
    if (!auth) {
      return fail(401, "UNAUTHENTICATED", "Please sign in again.");
    }
    return ok({
      user: toSessionUser(db, auth.user),
      csrf_token: ensureCsrfToken(),
    });
  }

  if (method === "POST" && path === "/auth/change-password") {
    const db = loadMockDatabase();
    const auth = await getAuthenticated(db);
    if (!auth) {
      return fail(401, "UNAUTHENTICATED", "Please sign in again.");
    }
    const parsed = passwordChangePayloadSchema.safeParse(request.body);
    if (!parsed.success) {
      return fail(
        422,
        "VALIDATION_ERROR",
        "Check the highlighted fields.",
        zonedFieldErrors(parsed.error.issues),
      );
    }
    if (db.passwords[auth.user.id] !== mockPasswordDigest(parsed.data.current_password)) {
      return fail(422, "INVALID_CURRENT_PASSWORD", "Current password is incorrect.", {
        current_password: "Current password is incorrect",
      });
    }
    db.passwords[auth.user.id] = mockPasswordDigest(parsed.data.new_password);
    auth.user.must_change_password = false;
    auth.user.updated_at = new Date().toISOString();
    saveMockDatabase(db);
    await issueSessionCookie(auth.user);
    return ok(null, 204);
  }

  if (method === "POST" && path === "/dev/mock/switch") {
    const db = loadMockDatabase();
    const auth = await getAuthenticated(db);
    if (!auth) {
      return fail(401, "UNAUTHENTICATED", "Please sign in again.");
    }
    const role = bodyRecord(request.body).role;
    if (typeof role !== "string" || !(ROLE_KEYS as readonly string[]).includes(role)) {
      return fail(422, "VALIDATION_ERROR", "Choose a valid role.");
    }
    const target = db.users.find((item) => item.is_active && item.role === (role as RoleKey));
    if (!target) {
      return fail(404, "NOT_FOUND", "No active user exists for that role.");
    }
    await issueSessionCookie(target);
    return ok({ user: toSessionUser(db, target) });
  }

  if (method === "POST" && path === "/dev/mock/reset") {
    const db = loadMockDatabase();
    const auth = await getAuthenticated(db);
    if (!auth) {
      return fail(401, "UNAUTHENTICATED", "Please sign in again.");
    }
    const fresh = resetMockDatabase();
    const target = fresh.users.find((item) => item.id === auth.user.id);
    if (!target || !target.is_active) {
      clearCookie(MOCK_SESSION_COOKIE);
      return fail(401, "UNAUTHENTICATED", "Please sign in again.");
    }
    await issueSessionCookie(target);
    return ok({ user: toSessionUser(fresh, target) });
  }

  const isFeatureRoute =
    path === "/departments" ||
    path.startsWith("/departments/") ||
    path === "/production-lines" ||
    path.startsWith("/production-lines/") ||
    path === "/skus" ||
    path.startsWith("/skus/") ||
    path === "/users" ||
    path.startsWith("/users/") ||
    path === "/production-orders" ||
    path.startsWith("/production-orders/") ||
    path.startsWith("/lines/") ||
    path === "/assignments" ||
    path.startsWith("/work-logs") ||
    path === "/material-requests" ||
    path === "/line-issues" ||
    path.startsWith("/line-issues/") ||
    path.startsWith("/worker/") ||
    path === "/attendance/clock-in" ||
    path === "/attendance/clock-out" ||
    path === "/attendance/me" ||
    path === "/attendance/me/manual" ||
    path.startsWith("/qc/") ||
    path === "/qc/inspections" ||
    path.startsWith("/inventory/") ||
    path === "/inventory/items" ||
    path === "/stock-movements" ||
    path === "/dispatch-logs" ||
    path.startsWith("/analytics/") ||
    path.startsWith("/reports/") ||
    path.startsWith("/admin/") ||
    path === "/audit-logs";
  if (isFeatureRoute) {
    const db = loadMockDatabase();
    const auth = await getAuthenticated(db);
    if (!auth) {
      return fail(401, "UNAUTHENTICATED", "Please sign in again.");
    }
    if (isAdminRoute(method, path)) {
      return handleAdminRequest({
        request,
        db,
        user: auth.user,
      });
    }
    return handleFeatureRequest({
      request,
      db,
      user: auth.user,
    });
  }

  return fail(404, "NOT_FOUND", "This mock endpoint does not exist.");
}
