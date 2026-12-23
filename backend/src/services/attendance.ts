import type { AppDatabase } from "./database-types";

export type AttendanceStatus = "present" | "clocked_in" | "absent" | "leave";

/**
 * Single source of truth for "was this user at work on this date" across the
 * application. A record with clock_out means the shift finished (present); an
 * open record means the worker is still on shift (clocked_in); no record means
 * absent. Aggregate "present" counts should include both present and
 * clocked_in because a clocked-in worker is on site.
 */
export function attendanceStatusFor(
  db: AppDatabase,
  userId: string,
  date: string,
): AttendanceStatus {
  const record = db.attendance_records.find(
    (item) => item.user_id === userId && item.work_date === date,
  );
  if (!record) return "absent";
  return record.clock_out ? "present" : "clocked_in";
}

export function isAttendedStatus(status: AttendanceStatus): boolean {
  return status === "present" || status === "clocked_in";
}
