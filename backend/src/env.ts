import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required"),
  DATABASE_SSL: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).default(5),
  FRONTEND_ORIGIN: z.string().trim().min(1).default("http://localhost:3000"),
  CSRF_SECRET: z.string().trim().min(32, "CSRF_SECRET must be at least 32 characters"),
  PLANT_TIME_ZONE: z.string().trim().min(1).default("Asia/Karachi"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export type BackendEnv = z.infer<typeof envSchema> & {
  frontendOrigins: string[];
};

let cached: BackendEnv | null = null;

export function getEnv(): BackendEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid backend environment: ${issues}`);
  }
  cached = {
    ...parsed.data,
    frontendOrigins: parsed.data.FRONTEND_ORIGIN.split(",")
      .map((value) => value.trim())
      .filter((value) => value.length > 0),
  };
  return cached;
}

export function envOr(key: string, fallback: string): string {
  return process.env[key]?.trim() || fallback;
}

export const DEFAULT_TIME_ZONE = process.env.PLANT_TIME_ZONE?.trim() || "Asia/Karachi";
export const SESSION_COOKIE_NAME = "factoryos_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;
