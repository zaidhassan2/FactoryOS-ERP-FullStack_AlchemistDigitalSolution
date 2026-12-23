import { randomUUID } from "node:crypto";
import pino from "pino";

const REDACT_PATHS = [
  "req.headers.cookie",
  "req.headers.authorization",
  'req.headers["x-csrf-token"]',
  "body.password",
  "body.current_password",
  "body.new_password",
  "body.confirm_password",
  "body.token",
];

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: { paths: REDACT_PATHS, censor: "[redacted]" },
});

export function requestId(): string {
  return randomUUID();
}
