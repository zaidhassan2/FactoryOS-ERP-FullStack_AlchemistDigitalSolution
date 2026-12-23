import "dotenv/config";
import express from "express";
import helmet from "helmet";
import type { NextFunction, Request, Response } from "express";
import {
  authenticateForApi,
  handleApiRequest,
  handleChangePassword,
  handleCsrf,
  handleLogin,
  handleLogout,
  handleSession,
} from "./services/auth";
import { getEnv } from "./env";
import { logger, requestId } from "./lib/logger";
import { queryDatabase } from "./services/database";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());

app.use((req: Request, res: Response, next: NextFunction) => {
  const id = requestId();
  res.setHeader("x-request-id", id);
  const start = Date.now();
  res.on("finish", () => {
    logger.info(
      {
        requestId: id,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - start,
      },
      "request",
    );
  });
  next();
});

app.get("/health", async (_req: Request, res: Response) => {
  try {
    await queryDatabase("SELECT 1");
    res.status(200).json({ status: "ok", db: "up" });
  } catch {
    res.status(503).json({ status: "degraded", db: "down" });
  }
});

function allowedOrigins(): string[] {
  return getEnv().frontendOrigins;
}

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin) {
    const allowed = allowedOrigins();
    if (!allowed.includes(origin)) {
      res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "This origin is not allowed to access the API.",
        },
      });
      return;
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, X-CSRF-Token");
    res.setHeader("Access-Control-Max-Age", "600");
    res.status(204).end();
    return;
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

app.use(express.json({ limit: "100kb" }));

function sendResponse(res: Response, response: { status: number; body: unknown }): void {
  res.status(response.status);
  if (response.status === 204) {
    res.end();
    return;
  }
  res.json(response.body);
}

type AsyncRoute = (req: Request, res: Response) => Promise<void>;

function route(handler: AsyncRoute) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res).catch(next);
  };
}

function isKnownApiRoute(method: string, path: string): boolean {
  const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  if (normalized === "/departments" || normalized.startsWith("/departments/")) return true;
  if (normalized === "/production-lines" || normalized.startsWith("/production-lines/"))
    return true;
  if (normalized === "/skus" || normalized.startsWith("/skus/")) return true;
  if (normalized === "/users" || normalized.startsWith("/users/")) return true;
  if (normalized === "/production-orders" || normalized.startsWith("/production-orders/"))
    return true;
  if (normalized.startsWith("/lines/")) return true;
  if (normalized === "/assignments" || normalized.startsWith("/assignments/")) return true;
  if (normalized === "/work-logs" || normalized.startsWith("/work-logs/")) return true;
  if (normalized === "/material-requests" || normalized.startsWith("/material-requests/"))
    return true;
  if (normalized === "/line-issues" || normalized.startsWith("/line-issues/")) return true;
  if (normalized.startsWith("/worker/")) return true;
  if (normalized.startsWith("/attendance/")) return true;
  if (normalized === "/qc/inspections" || normalized === "/qc/summary") return true;
  if (normalized.startsWith("/qc/")) return true;
  if (normalized.startsWith("/inventory/")) return true;
  if (normalized === "/stock-movements" || normalized.startsWith("/stock-movements/")) return true;
  if (normalized === "/dispatch-logs" || normalized.startsWith("/dispatch-logs/")) return true;
  if (normalized.startsWith("/analytics/")) return true;
  if (normalized.startsWith("/reports/")) return true;
  if (normalized === "/admin/summary" || normalized.startsWith("/admin/")) return true;
  if (normalized === "/audit-logs") return true;
  return method === "OPTIONS";
}

app.get("/auth/csrf", route(handleCsrf));
app.post("/auth/login", route(handleLogin));
app.post("/auth/logout", route(handleLogout));
app.get("/auth/session", route(handleSession));
app.post("/auth/change-password", route(handleChangePassword));

app.use(
  route(async (req, res) => {
    const method = req.method.toUpperCase();
    if (!isKnownApiRoute(method, req.path)) {
      sendResponse(res, {
        status: 404,
        body: {
          error: {
            code: "NOT_FOUND",
            message: "This endpoint does not exist.",
          },
        },
      });
      return;
    }
    const session = await authenticateForApi(req, res);
    if (!session) return;
    const response = await handleApiRequest(req, session);
    sendResponse(res, response);
  }),
);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof SyntaxError) {
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid JSON body.",
      },
    });
    return;
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    (error as { type?: string }).type === "entity.too.large"
  ) {
    res.status(413).json({
      error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large." },
    });
    return;
  }
  logger.error({ err: error }, "API request failed");
  if (res.headersSent) return;
  res.status(500).json({
    error: {
      code: "INTERNAL",
      message: "Something went wrong. Please try again.",
    },
  });
});

export default app;
