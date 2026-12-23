import express from "express";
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

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

function allowedOrigins(): string[] {
  const configured =
    process.env.FRONTEND_ORIGIN?.trim() || "http://localhost:3000,http://localhost:3001";
  return configured
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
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

app.use(express.json({ limit: "1mb" }));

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
  if (normalized === "/production-lines" || normalized.startsWith("/production-lines/")) return true;
  if (normalized === "/skus" || normalized.startsWith("/skus/")) return true;
  if (normalized === "/users" || normalized.startsWith("/users/")) return true;
  if (normalized === "/production-orders" || normalized.startsWith("/production-orders/")) return true;
  if (normalized.startsWith("/lines/")) return true;
  if (normalized === "/assignments" || normalized.startsWith("/assignments/")) return true;
  if (normalized === "/work-logs" || normalized.startsWith("/work-logs/")) return true;
  if (normalized === "/material-requests" || normalized.startsWith("/material-requests/")) return true;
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
  const message = error instanceof Error ? error.message : "Unexpected error";
  console.error(`API request failed: ${message}`);
  if (res.headersSent) return;
  res.status(500).json({
    error: {
      code: "INTERNAL",
      message: "Something went wrong. Please try again.",
    },
  });
});

export default app;
