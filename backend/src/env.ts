export const DEFAULT_TIME_ZONE = process.env.PLANT_TIME_ZONE?.trim() || "Asia/Karachi";
export const SESSION_COOKIE_NAME = "factoryos_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;
export const DATABASE_URL = process.env.DATABASE_URL ?? "";
