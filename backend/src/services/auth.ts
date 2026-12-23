import crypto from "node:crypto";
import type { Request, Response } from "express";
import type pg from "pg";
import { getPool, queryDatabase, runDatabaseRequest } from "./database";
import type { BackendResponse } from "./database-types";
import { loginSchema, passwordChangePayloadSchema } from "../lib/validation";
import { getHomeRoute } from "../lib/rbac";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "../env";
import type { SessionUser, AuthSessionResponse, LoginResponse } from "../types/api";
import type { RoleKey, User } from "../types/domain";
import { passwordDigest, verifyPassword } from "./password";

const LOGIN_WINDOW_MINUTES = 15;
const LOGIN_MAX_FAILURES = 5;
const RATE_LIMIT_MESSAGE = "Too many attempts. Try again in a few minutes.";
const CSRF_INVALID_MESSAGE = "Your security token is missing or invalid. Refresh and try again.";

const processFallbackSecret = crypto.randomBytes(32).toString("hex");

function csrfSecret(): string {
  return process.env.CSRF_SECRET?.trim() || processFallbackSecret;
}

function base64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function signAnonymousCsrf(nonce: string, expiryMs: number): string {
  const payload = `${nonce}.${expiryMs}`;
  const signature = crypto.createHmac("sha256", csrfSecret()).update(payload).digest("base64url");
  return `${base64Url(payload)}.${signature}`;
}

export function createAnonymousCsrfToken(): string {
  const nonce = crypto.randomBytes(18).toString("hex");
  const expiryMs = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  return signAnonymousCsrf(nonce, expiryMs);
}

export function isAnonymousCsrfTokenValid(token: string | null | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  let payload: string;
  try {
    payload = Buffer.from(parts[0], "base64url").toString("utf8");
  } catch {
    return false;
  }
  const signature = parts[1];
  const expected = crypto.createHmac("sha256", csrfSecret()).update(payload).digest("base64url");
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return false;
  if (!crypto.timingSafeEqual(providedBuffer, expectedBuffer)) return false;
  const separator = payload.lastIndexOf(".");
  if (separator <= 0) return false;
  const expiryMs = Number(payload.slice(separator + 1));
  return Number.isFinite(expiryMs) && expiryMs > Date.now();
}

export function readCookieFromHeader(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    if (trimmed.slice(0, index) === name) {
      try {
        return decodeURIComponent(trimmed.slice(index + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function sessionTokenHash(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function serializeSessionCookie(token: string): string {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

function serializeExpiredCookie(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export interface SessionContext {
  sessionId: string;
  userId: string;
  csrfToken: string;
  expiresAt: string;
  user: User;
}

interface SessionRow {
  id: string;
  full_name: string;
  email: string;
  role: RoleKey;
  department_id: string | null;
  line_id: string | null;
  supervisor_id: string | null;
  shift: User["shift"];
  is_active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  session_id: string;
  csrf_token: string;
  expires_at: string;
  last_seen_at: string;
}

export async function findSessionByToken(token: string | null): Promise<SessionContext | null> {
  if (!token) return null;
  const result = await queryDatabase<SessionRow>(
    `SELECT u.id, u.full_name, u.email, u.role, u.department_id, u.line_id, u.supervisor_id,
            u.shift, u.is_active, u.must_change_password, u.last_login_at, u.created_at, u.updated_at,
            s.id AS session_id, s.csrf_token, s.expires_at, s.last_seen_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active = true
      LIMIT 1`,
    [sessionTokenHash(token)],
  );
  const row = result.rows[0];
  if (!row) return null;
  if (Date.now() - new Date(row.last_seen_at).getTime() > 60_000) {
    await queryDatabase("UPDATE sessions SET last_seen_at = now() WHERE id = $1", [row.session_id]);
  }
  const user: User = {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    department_id: row.department_id,
    line_id: row.line_id,
    supervisor_id: row.supervisor_id,
    shift: row.shift,
    is_active: row.is_active,
    must_change_password: row.must_change_password,
    last_login_at: row.last_login_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  return {
    sessionId: row.session_id,
    userId: row.id,
    csrfToken: row.csrf_token,
    expiresAt: row.expires_at,
    user,
  };
}

export async function getSessionFromRequest(req: Request): Promise<SessionContext | null> {
  const token = readCookieFromHeader(req.headers.cookie, SESSION_COOKIE_NAME);
  return findSessionByToken(token);
}

async function fetchSessionUser(
  client: pg.PoolClient | pg.Pool,
  userId: string,
): Promise<SessionUser | null> {
  const result = await client.query<{
    id: string;
    full_name: string;
    email: string;
    role: RoleKey;
    department_id: string | null;
    line_id: string | null;
    supervisor_id: string | null;
    shift: User["shift"];
    is_active: boolean;
    must_change_password: boolean;
    last_login_at: string | null;
    created_at: string;
    updated_at: string;
    department_name: string | null;
    line_name: string | null;
    supervisor_name: string | null;
  }>(
    `SELECT u.id, u.full_name, u.email, u.role, u.department_id, u.line_id, u.supervisor_id,
            u.shift, u.is_active, u.must_change_password, u.last_login_at, u.created_at, u.updated_at,
            d.name AS department_name, l.name AS line_name, sup.full_name AS supervisor_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN production_lines l ON l.id = u.line_id
       LEFT JOIN users sup ON sup.id = u.supervisor_id
      WHERE u.id = $1
      LIMIT 1`,
    [userId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    department_id: row.department_id,
    line_id: row.line_id,
    supervisor_id: row.supervisor_id,
    shift: row.shift,
    is_active: row.is_active,
    must_change_password: row.must_change_password,
    last_login_at: row.last_login_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    department_name: row.department_name,
    line_name: row.line_name,
    supervisor_name: row.supervisor_name,
    avatar_src: null,
    home_route: getHomeRoute(row.role),
  };
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>,
): BackendResponse {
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

function fieldErrorsFromIssues(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

function sendJson(res: Response, response: BackendResponse): void {
  res.status(response.status);
  if (response.status === 204) {
    res.end();
    return;
  }
  res.json(response.body);
}

function requestIp(req: Request): string | null {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0]?.trim() ?? null;
  }
  return req.ip ?? null;
}

function timingSafeTokenEquals(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function isCsrfValidForRequest(req: Request, session: SessionContext | null): boolean {
  const header = req.header("x-csrf-token") ?? "";
  if (!header) return false;
  if (session) {
    return timingSafeTokenEquals(header, session.csrfToken);
  }
  return isAnonymousCsrfTokenValid(header);
}

async function createSession(
  client: pg.PoolClient,
  userId: string,
  meta: { ip: string | null; userAgent: string | null },
): Promise<{ token: string; csrfToken: string }> {
  const token = crypto.randomBytes(32).toString("hex");
  const csrfToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = sessionTokenHash(token);
  const userAgent = meta.userAgent ? meta.userAgent.slice(0, 300) : null;
  await client.query(
    `INSERT INTO sessions (user_id, token_hash, csrf_token, expires_at, last_seen_at, user_agent, ip)
     VALUES ($1, $2, $3, now() + make_interval(secs => $4), now(), $5, $6)`,
    [userId, tokenHash, csrfToken, SESSION_MAX_AGE_SECONDS, userAgent, meta.ip],
  );
  return { token, csrfToken };
}

export async function handleCsrf(req: Request, res: Response): Promise<void> {
  const session = await getSessionFromRequest(req);
  const token = session ? session.csrfToken : createAnonymousCsrfToken();
  res.setHeader("Cache-Control", "no-store");
  sendJson(res, { status: 200, body: { csrf_token: token } });
}

export async function handleLogin(req: Request, res: Response): Promise<void> {
  const session = await getSessionFromRequest(req);
  if (!isCsrfValidForRequest(req, session)) {
    sendJson(res, errorResponse(403, "CSRF_INVALID", CSRF_INVALID_MESSAGE));
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    sendJson(
      res,
      errorResponse(
        422,
        "VALIDATION_ERROR",
        "Enter a valid email and password.",
        fieldErrorsFromIssues(parsed.error.issues),
      ),
    );
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const ip = requestIp(req);
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const rateResult = await client.query<{ count: string }>(
      `SELECT count(*)::text AS count
         FROM login_attempts
        WHERE success = false
          AND lower(email) = $1
          AND attempted_at > now() - make_interval(mins => $2)`,
      [email, LOGIN_WINDOW_MINUTES],
    );
    const failureCount = Number(rateResult.rows[0]?.count ?? "0");
    if (failureCount >= LOGIN_MAX_FAILURES) {
      await client.query("COMMIT");
      sendJson(res, errorResponse(429, "RATE_LIMITED", RATE_LIMIT_MESSAGE));
      return;
    }

    const userResult = await client.query<{
      id: string;
      is_active: boolean;
      role: RoleKey;
      must_change_password: boolean;
      password_hash: string;
    }>(
      `SELECT id, is_active, role, must_change_password, password_hash
         FROM users
        WHERE lower(email) = $1
        LIMIT 1`,
      [email],
    );
    const row = userResult.rows[0];
    const storedHash = row?.password_hash ?? passwordDigest(crypto.randomBytes(32).toString("hex"));
    const passwordMatches = await verifyPassword(parsed.data.password, storedHash);
    if (!row || !row.is_active || !passwordMatches) {
      await client.query(
        `INSERT INTO login_attempts (email, ip, success)
         VALUES ($1, $2, false)`,
        [email, ip],
      );
      await client.query("COMMIT");
      sendJson(res, errorResponse(401, "INVALID_CREDENTIALS", "Invalid email or password"));
      return;
    }

    const now = new Date().toISOString();
    await client.query("UPDATE users SET last_login_at = $1, updated_at = $2 WHERE id = $3", [
      now,
      now,
      row.id,
    ]);
    const { token } = await createSession(client, row.id, {
      ip,
      userAgent: (req.headers["user-agent"] as string | undefined) ?? null,
    });
    const sessionUser = await fetchSessionUser(client, row.id);
    if (!sessionUser) {
      await client.query("ROLLBACK");
      sendJson(res, errorResponse(401, "INVALID_CREDENTIALS", "Invalid email or password"));
      return;
    }
    await client.query("COMMIT");
    res.setHeader("Set-Cookie", serializeSessionCookie(token));
    res.setHeader("Cache-Control", "no-store");
    const body: LoginResponse = { user: sessionUser };
    sendJson(res, { status: 200, body });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function handleSession(req: Request, res: Response): Promise<void> {
  const session = await getSessionFromRequest(req);
  if (!session) {
    sendJson(res, errorResponse(401, "UNAUTHENTICATED", "Please sign in again."));
    return;
  }
  const client = await getPool().connect();
  try {
    const user = await fetchSessionUser(client, session.userId);
    if (!user) {
      sendJson(res, errorResponse(401, "UNAUTHENTICATED", "Please sign in again."));
      return;
    }
    const body: AuthSessionResponse = { user, csrf_token: session.csrfToken };
    res.setHeader("Cache-Control", "no-store");
    sendJson(res, { status: 200, body });
  } finally {
    client.release();
  }
}

export async function handleLogout(req: Request, res: Response): Promise<void> {
  const session = await getSessionFromRequest(req);
  if (!isCsrfValidForRequest(req, session)) {
    sendJson(res, errorResponse(403, "CSRF_INVALID", CSRF_INVALID_MESSAGE));
    return;
  }
  if (session) {
    await queryDatabase("DELETE FROM sessions WHERE id = $1", [session.sessionId]);
  }
  res.setHeader("Set-Cookie", serializeExpiredCookie());
  res.status(204).end();
}

export async function handleChangePassword(req: Request, res: Response): Promise<void> {
  const session = await getSessionFromRequest(req);
  if (!session) {
    sendJson(res, errorResponse(401, "UNAUTHENTICATED", "Please sign in again."));
    return;
  }
  if (!isCsrfValidForRequest(req, session)) {
    sendJson(res, errorResponse(403, "CSRF_INVALID", CSRF_INVALID_MESSAGE));
    return;
  }
  const parsed = passwordChangePayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    sendJson(
      res,
      errorResponse(
        422,
        "VALIDATION_ERROR",
        "Check the highlighted fields.",
        fieldErrorsFromIssues(parsed.error.issues),
      ),
    );
    return;
  }
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE id = $1 FOR UPDATE",
      [session.userId],
    );
    const currentHash = result.rows[0]?.password_hash;
    if (!currentHash || !(await verifyPassword(parsed.data.current_password, currentHash))) {
      await client.query("ROLLBACK");
      sendJson(
        res,
        errorResponse(422, "INVALID_CURRENT_PASSWORD", "Current password is incorrect.", {
          current_password: "Current password is incorrect",
        }),
      );
      return;
    }
    const newHash = passwordDigest(parsed.data.new_password);
    const now = new Date().toISOString();
    await client.query(
      `UPDATE users
          SET password_hash = $1, must_change_password = false, updated_at = $2
        WHERE id = $3`,
      [newHash, now, session.userId],
    );
    await client.query("DELETE FROM sessions WHERE user_id = $1", [session.userId]);
    const { token } = await createSession(client, session.userId, {
      ip: requestIp(req),
      userAgent: (req.headers["user-agent"] as string | undefined) ?? null,
    });
    await client.query("COMMIT");
    res.setHeader("Set-Cookie", serializeSessionCookie(token));
    res.status(204).end();
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function authenticateForApi(
  req: Request,
  res: Response,
): Promise<SessionContext | null> {
  const session = await getSessionFromRequest(req);
  if (!session) {
    sendJson(res, errorResponse(401, "UNAUTHENTICATED", "Please sign in again."));
    return null;
  }
  if (session.user.must_change_password) {
    sendJson(
      res,
      errorResponse(403, "FORBIDDEN", "You must change your password before using FactoryOS."),
    );
    return null;
  }
  if (req.method.toUpperCase() !== "GET" && req.method.toUpperCase() !== "HEAD") {
    if (!isCsrfValidForRequest(req, session)) {
      sendJson(res, errorResponse(403, "CSRF_INVALID", CSRF_INVALID_MESSAGE));
      return null;
    }
  }
  return session;
}

export async function handleApiRequest(
  req: Request,
  session: SessionContext,
): Promise<BackendResponse> {
  const path = req.path.length > 1 && req.path.endsWith("/") ? req.path.slice(0, -1) : req.path;
  const { isAdminRoute, handleAdminRequest } = await import("./admin");
  const { handleFeatureRequest } = await import("./features");
  const normalizedQuery: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(req.query)) {
    if (typeof value === "string") normalizedQuery[key] = value;
    else if (Array.isArray(value) && typeof value[0] === "string") normalizedQuery[key] = value[0];
  }
  const request = {
    method: req.method.toUpperCase(),
    path,
    query: normalizedQuery,
    body: req.body,
    csrfHeader: req.header("x-csrf-token") ?? null,
  };
  return runDatabaseRequest((db) => {
    const user = db.users.find((item) => item.id === session.userId);
    if (!user) {
      return errorResponse(401, "UNAUTHENTICATED", "Please sign in again.");
    }
    if (user.must_change_password) {
      return errorResponse(
        403,
        "FORBIDDEN",
        "You must change your password before using FactoryOS.",
      );
    }
    const context = { request, db, user };
    if (isAdminRoute(request.method, request.path)) {
      return handleAdminRequest(context);
    }
    return handleFeatureRequest(context);
  });
}
