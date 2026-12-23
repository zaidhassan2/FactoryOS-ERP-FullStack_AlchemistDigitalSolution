import type { AppDatabase } from "./database-types";

/** Business handlers call this marker after mutations; the request transaction persists all changed rows. */
export function commitSnapshot(_db: AppDatabase): void {
  // Intentional no-op: persistence is performed atomically by the request transaction wrapper.
}
