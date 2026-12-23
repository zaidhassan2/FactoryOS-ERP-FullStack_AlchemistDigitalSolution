import type { MockDatabase } from "@/mocks/types";
import { createSeedDatabase } from "@/mocks/seed";

const STORAGE_KEY = "factoryos_mock_db_v2";

function isDatabase(value: unknown): value is MockDatabase {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<MockDatabase>;
  return (
    Array.isArray(candidate.users) &&
    Array.isArray(candidate.departments) &&
    Array.isArray(candidate.production_orders) &&
    typeof candidate.passwords === "object" &&
    candidate.passwords !== null
  );
}

function normalizeDatabase(database: MockDatabase): MockDatabase {
  for (const department of database.departments) {
    if (typeof department.is_active !== "boolean") {
      department.is_active = true;
    }
  }
  if (!Array.isArray(database.failed_login_attempts)) {
    database.failed_login_attempts = [];
  }
  return database;
}

export function loadMockDatabase(): MockDatabase {
  if (typeof window === "undefined") {
    return createSeedDatabase();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isDatabase(parsed)) return normalizeDatabase(parsed);
    }
  } catch {
    // Fall through to a fresh seed if storage is unavailable or corrupt.
  }
  const seeded = createSeedDatabase();
  saveMockDatabase(seeded);
  return seeded;
}

export function saveMockDatabase(database: MockDatabase): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
  } catch {
    // Storage may be unavailable (private mode/quota); state stays in memory per request.
  }
}

export function resetMockDatabase(): MockDatabase {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors on reset.
    }
  }
  const seeded = createSeedDatabase();
  saveMockDatabase(seeded);
  return seeded;
}
