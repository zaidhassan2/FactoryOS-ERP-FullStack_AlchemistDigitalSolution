import type { MockDatabase, MockHandlerResponse } from "@/mocks/types";
import {
  fail,
  includesInsensitive,
  ok,
  paginate,
  parsePagination,
  queryValue,
  toDepartmentWithRelations,
  toLineWithRelations,
  toSkuWithRelations,
  toUserWithRelations,
  validationFail,
  zonedFieldErrors,
  type FeatureRequestContext,
} from "@/mocks/features";
import { saveMockDatabase } from "@/mocks/store";
import { isValidDateOnly, toPlantDateOnly } from "@/lib/dates";
import { redactDetails } from "@/lib/redact";
import { mockPasswordDigest } from "@/mocks/password";
import {
  createDepartmentPayloadSchema,
  createProductionLinePayloadSchema,
  createSkuPayloadSchema,
  createUserPayloadSchema,
  updateDepartmentPayloadSchema,
  updateProductionLinePayloadSchema,
  updateSkuPayloadSchema,
  updateUserPayloadSchema,
  userReasonPayloadSchema,
} from "@/lib/validation/admin";
import { ROLE_KEYS } from "@/lib/rbac";
import type {
  AuditLog,
  Department,
  ProductSku,
  ProductionLine,
  RoleKey,
  User,
} from "@/types/domain";

const DEPARTMENT_ROLES = new Set<RoleKey>(["dept_head", "supervisor", "worker"]);
const LINE_ROLES = new Set<RoleKey>(["supervisor", "worker"]);
const SHIFT_ROLES = new Set<RoleKey>(["worker", "supervisor"]);

interface AuditLogView extends AuditLog {
  summary: string;
}

function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function requireAdmin(user: User): MockHandlerResponse | null {
  if (user.role !== "admin") {
    return fail(403, "FORBIDDEN", "Only administrators can perform this action.");
  }
  return null;
}

function randomIndex(max: number): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] % max;
}

function generateTemporaryPassword(): string {
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const pick = (source: string) => source[randomIndex(source.length)];
  const characters = [
    pick(lower),
    pick(lower),
    pick(lower),
    pick(lower),
    pick(upper),
    pick(upper),
    pick(upper),
    pick(digits),
    pick(digits),
    pick(digits),
    pick(symbols),
    pick(symbols),
  ];
  for (let i = characters.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    const temporary = characters[i];
    characters[i] = characters[j];
    characters[j] = temporary;
  }
  return `Fos${characters.join("")}`;
}

function humanize(value: string): string {
  const spaced = value.replace(/[._-]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const PREVIEW_KEY_ORDER = [
  "reason",
  "full_name",
  "name",
  "code",
  "email",
  "role",
  "batch_code",
  "target_quantity",
  "units_completed",
  "quantity",
  "resolution_note",
  "escalation_note",
  "note",
  "is_active",
];

function previewValue(value: unknown): string {
  if (typeof value === "string") return value.length > 72 ? `${value.slice(0, 69)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null || value === undefined) return "—";
  try {
    const serialized = JSON.stringify(value);
    return serialized.length > 72 ? `${serialized.slice(0, 69)}…` : serialized;
  } catch {
    return "—";
  }
}

function buildAuditSummary(log: AuditLog): string {
  const safe = redactDetails(log.details);
  const entries = Object.entries(safe).filter(
    ([key, value]) =>
      value !== null &&
      value !== undefined &&
      value !== "" &&
      !/password|token|secret|csrf|authorization|cookie/i.test(key),
  );
  entries.sort((a, b) => {
    const aIndex = PREVIEW_KEY_ORDER.indexOf(a[0]);
    const bIndex = PREVIEW_KEY_ORDER.indexOf(b[0]);
    return (aIndex === -1 ? 99 : aIndex) - (bIndex === -1 ? 99 : bIndex);
  });
  if (entries.length === 0) {
    return `${humanize(log.action)} on ${log.table_name}`;
  }
  return entries
    .slice(0, 3)
    .map(([key, value]) => `${humanize(key)}: ${previewValue(value)}`)
    .join(" · ");
}

function formatAuditLog(log: AuditLog): AuditLogView {
  return {
    ...log,
    details: redactDetails(log.details),
    summary: buildAuditSummary(log),
    created_at: log.created_at,
  };
}

function pushAudit(
  db: MockDatabase,
  actor: User,
  action: string,
  tableName: string,
  targetId: string,
  details: Record<string, unknown>,
): void {
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: actor.id,
    actor_name: actor.full_name,
    actor_role: actor.role,
    action,
    table_name: tableName,
    target_id: targetId,
    details: redactDetails(details),
    created_at: new Date().toISOString(),
  });
}

function activeAdminCount(db: MockDatabase): number {
  return db.users.filter((item) => item.role === "admin" && item.is_active).length;
}

function formatUserActivity(log: AuditLog): AuditLogView {
  return formatAuditLog(log);
}

function handleAdminSummary({ db }: FeatureRequestContext): MockHandlerResponse {
  const usersByRole = Object.fromEntries(ROLE_KEYS.map((role) => [role, 0])) as Record<
    RoleKey,
    number
  >;
  const activeUsersByRole = Object.fromEntries(ROLE_KEYS.map((role) => [role, 0])) as Record<
    RoleKey,
    number
  >;
  for (const user of db.users) {
    usersByRole[user.role] += 1;
    if (user.is_active) activeUsersByRole[user.role] += 1;
  }
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const failedLogins = (db.failed_login_attempts ?? []).filter(
    (attempt) => attempt.attempted_at >= cutoff,
  ).length;
  const recentActivity = [...db.audit_logs]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 10)
    .map(formatAuditLog);
  const activeUsers = db.users.filter((user) => user.is_active);
  return ok({
    generated_at: new Date().toISOString(),
    total_users: db.users.length,
    active_users: activeUsers.length,
    inactive_users: db.users.length - activeUsers.length,
    users_by_role: usersByRole,
    active_users_by_role: activeUsersByRole,
    must_change_password_count: activeUsers.filter((user) => user.must_change_password).length,
    failed_logins_24h: failedLogins,
    recent_activity: recentActivity,
  });
}

function handleCreateUser({ request, db, user }: FeatureRequestContext): MockHandlerResponse {
  const parsed = createUserPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;
  const email = input.email.toLowerCase();
  if (db.users.some((item) => item.email.toLowerCase() === email)) {
    return fail(409, "CONFLICT", "An account with this email already exists.", {
      email: "Email is already in use",
    });
  }

  const departmentId = DEPARTMENT_ROLES.has(input.role) ? (input.department_id ?? null) : null;
  const lineId = LINE_ROLES.has(input.role) ? (input.line_id ?? null) : null;
  const shift = SHIFT_ROLES.has(input.role) ? (input.shift ?? null) : null;

  let department: Department | undefined;
  if (departmentId) {
    department = db.departments.find((item) => item.id === departmentId);
    if (!department || !department.is_active) {
      return validationFail({ department_id: "Choose an active department." });
    }
  }
  let line: ProductionLine | undefined;
  if (lineId) {
    line = db.production_lines.find((item) => item.id === lineId);
    if (!line || !line.is_active) {
      return validationFail({ line_id: "Choose an active production line." });
    }
    if (line.department_id !== departmentId) {
      return validationFail({ line_id: "Select a line in the chosen department." });
    }
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const temporaryPassword = generateTemporaryPassword();
  const supervisorId = input.role === "worker" ? (line?.supervisor_id ?? null) : null;
  const created: User = {
    id,
    full_name: input.full_name,
    email,
    role: input.role,
    department_id: departmentId,
    line_id: lineId,
    supervisor_id: supervisorId,
    shift,
    is_active: true,
    must_change_password: true,
    last_login_at: null,
    created_at: now,
    updated_at: now,
  };
  db.users.push(created);
  db.passwords[id] = mockPasswordDigest(temporaryPassword);
  pushAudit(db, user, "user.created", "users", id, {
    full_name: created.full_name,
    email: created.email,
    role: created.role,
    department_id: created.department_id,
    line_id: created.line_id,
    shift: created.shift,
  });
  saveMockDatabase(db);
  return ok({ user: toUserWithRelations(db, created), temporary_password: temporaryPassword }, 201);
}

function handleGetUser(context: FeatureRequestContext, userId: string): MockHandlerResponse {
  const target = context.db.users.find((item) => item.id === userId);
  if (!target) return fail(404, "NOT_FOUND", "User not found.");
  return ok(toUserWithRelations(context.db, target));
}

function handleUpdateUser(context: FeatureRequestContext, userId: string): MockHandlerResponse {
  const { request, db, user } = context;
  const target = db.users.find((item) => item.id === userId);
  if (!target) return fail(404, "NOT_FOUND", "User not found.");
  const parsed = updateUserPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;

  const nextFullName = input.full_name ?? target.full_name;
  const nextRole = input.role ?? target.role;
  const requestedDept =
    input.department_id !== undefined ? input.department_id : target.department_id;
  const requestedLine = input.line_id !== undefined ? input.line_id : target.line_id;
  const requestedShift = input.shift !== undefined ? input.shift : target.shift;
  const nextDept = DEPARTMENT_ROLES.has(nextRole) ? requestedDept : null;
  const nextLine = LINE_ROLES.has(nextRole) ? requestedLine : null;
  const nextShift = SHIFT_ROLES.has(nextRole) ? requestedShift : null;

  const fieldErrors: Record<string, string> = {};
  if (DEPARTMENT_ROLES.has(nextRole) && !nextDept) {
    fieldErrors.department_id = "Department is required for this role";
  }
  if (LINE_ROLES.has(nextRole) && !nextLine) {
    fieldErrors.line_id = "Production line is required for this role";
  }
  if (SHIFT_ROLES.has(nextRole) && !nextShift) {
    fieldErrors.shift = "Shift is required for this role";
  }
  if (Object.keys(fieldErrors).length > 0) return validationFail(fieldErrors);

  let department: Department | undefined;
  if (nextDept) {
    department = db.departments.find((item) => item.id === nextDept);
    if (!department || (nextDept !== target.department_id && !department.is_active)) {
      return validationFail({ department_id: "Choose an active department." });
    }
  }
  let line: ProductionLine | undefined;
  if (nextLine) {
    line = db.production_lines.find((item) => item.id === nextLine);
    if (!line || (nextLine !== target.line_id && !line.is_active)) {
      return validationFail({ line_id: "Choose an active production line." });
    }
    if (line.department_id !== nextDept) {
      return validationFail({ line_id: "Select a line in the chosen department." });
    }
  }

  const roleChanged = nextRole !== target.role;
  const departmentChanged = nextDept !== target.department_id;
  if (roleChanged && target.id === user.id) {
    return fail(409, "CONFLICT", "You cannot change your own role.");
  }
  if (target.role === "admin" && target.is_active && roleChanged && activeAdminCount(db) <= 1) {
    return fail(409, "CONFLICT", "The last active administrator cannot be demoted.");
  }
  if (roleChanged || departmentChanged) {
    const hasOpenAssignment = db.production_assignments.some(
      (assignment) => assignment.worker_id === target.id && assignment.status === "assigned",
    );
    const hasOpenWorkLog = db.work_and_output_logs.some(
      (log) => log.worker_id === target.id && log.status === "submitted",
    );
    if (hasOpenAssignment || hasOpenWorkLog) {
      return fail(
        409,
        "CONFLICT",
        "Reassign or close this user's open assignments and submitted work logs before changing their role or department.",
      );
    }
  }

  const changedFields: string[] = [];
  if (nextFullName !== target.full_name) changedFields.push("full_name");
  if (roleChanged) changedFields.push("role");
  if (departmentChanged) changedFields.push("department_id");
  if (nextLine !== target.line_id) changedFields.push("line_id");
  if (nextShift !== target.shift) changedFields.push("shift");

  const previousRole = target.role;
  const previousDept = target.department_id;
  target.full_name = nextFullName;
  target.role = nextRole;
  target.department_id = nextDept;
  target.line_id = nextLine;
  target.shift = nextShift;
  target.supervisor_id = nextRole === "worker" ? (line?.supervisor_id ?? null) : null;
  target.updated_at = new Date().toISOString();

  pushAudit(db, user, "user.updated", "users", target.id, {
    full_name: target.full_name,
    changed_fields: changedFields.join(",") || "none",
  });
  if (roleChanged) {
    pushAudit(db, user, "user.role_changed", "users", target.id, {
      from_role: previousRole,
      to_role: target.role,
    });
  }
  if (departmentChanged) {
    pushAudit(db, user, "user.department_changed", "users", target.id, {
      from_department_id: previousDept,
      to_department_id: target.department_id,
    });
  }
  saveMockDatabase(db);
  return ok(toUserWithRelations(db, target));
}

function handleDeactivateUser(context: FeatureRequestContext, userId: string): MockHandlerResponse {
  const { request, db, user } = context;
  const target = db.users.find((item) => item.id === userId);
  if (!target) return fail(404, "NOT_FOUND", "User not found.");
  const parsed = userReasonPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  if (target.id === user.id) {
    return fail(409, "CONFLICT", "You cannot deactivate your own account.");
  }
  if (!target.is_active) {
    return fail(409, "CONFLICT", "This user is already inactive.");
  }
  if (target.role === "admin" && activeAdminCount(db) <= 1) {
    return fail(409, "CONFLICT", "The last active administrator cannot be deactivated.");
  }

  const openAssignments = db.production_assignments.filter(
    (assignment) => assignment.worker_id === target.id && assignment.status === "assigned",
  );
  const openAttendance = db.attendance_records.filter(
    (record) => record.user_id === target.id && record.clock_out === null,
  );
  const supervisedLines = db.production_lines.filter(
    (line) => line.supervisor_id === target.id && line.is_active,
  );
  if (openAssignments.length > 0 || openAttendance.length > 0 || supervisedLines.length > 0) {
    const blockers: string[] = [];
    if (openAssignments.length > 0) blockers.push("reassign their open production assignment");
    if (openAttendance.length > 0) blockers.push("close their open clock-in");
    if (supervisedLines.length > 0) {
      blockers.push(
        `assign another supervisor to ${supervisedLines.map((line) => line.name).join(", ")}`,
      );
    }
    return fail(409, "CONFLICT", `Cannot deactivate this user: ${blockers.join("; ")} first.`);
  }

  target.is_active = false;
  target.updated_at = new Date().toISOString();
  pushAudit(db, user, "user.deactivated", "users", target.id, {
    full_name: target.full_name,
    email: target.email,
    reason: parsed.data.reason,
  });
  saveMockDatabase(db);
  return ok(toUserWithRelations(db, target));
}

function handleReactivateUser(context: FeatureRequestContext, userId: string): MockHandlerResponse {
  const { request, db, user } = context;
  const target = db.users.find((item) => item.id === userId);
  if (!target) return fail(404, "NOT_FOUND", "User not found.");
  const parsed = userReasonPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  if (target.is_active) {
    return fail(409, "CONFLICT", "This user is already active.");
  }
  target.is_active = true;
  target.updated_at = new Date().toISOString();
  pushAudit(db, user, "user.reactivated", "users", target.id, {
    full_name: target.full_name,
    email: target.email,
    reason: parsed.data.reason,
  });
  saveMockDatabase(db);
  return ok(toUserWithRelations(db, target));
}

function handleResetUserPassword(
  context: FeatureRequestContext,
  userId: string,
): MockHandlerResponse {
  const { db, user } = context;
  const target = db.users.find((item) => item.id === userId);
  if (!target) return fail(404, "NOT_FOUND", "User not found.");
  const temporaryPassword = generateTemporaryPassword();
  db.passwords[target.id] = mockPasswordDigest(temporaryPassword);
  target.must_change_password = true;
  target.updated_at = new Date().toISOString();
  pushAudit(db, user, "user.password_reset", "users", target.id, {
    full_name: target.full_name,
    email: target.email,
  });
  saveMockDatabase(db);
  return ok({
    user: toUserWithRelations(db, target),
    temporary_password: temporaryPassword,
  });
}

function handleUserActivity(context: FeatureRequestContext, userId: string): MockHandlerResponse {
  const { request, db } = context;
  const target = db.users.find((item) => item.id === userId);
  if (!target) return fail(404, "NOT_FOUND", "User not found.");
  const { page, pageSize } = parsePagination(request, 10);
  const logs = db.audit_logs
    .filter((log) => log.actor_id === target.id || log.target_id === target.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(formatUserActivity);
  return ok(paginate(logs, page, pageSize));
}

function handleCreateDepartment({ request, db, user }: FeatureRequestContext): MockHandlerResponse {
  const parsed = createDepartmentPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;
  if (
    db.departments.some((department) => department.code.toLowerCase() === input.code.toLowerCase())
  ) {
    return fail(409, "CONFLICT", "A department with this code already exists.", {
      code: "Code is already in use",
    });
  }
  let headUserId: string | null = null;
  if (input.head_user_id) {
    const head = db.users.find((item) => item.id === input.head_user_id);
    if (!head || !head.is_active || head.role !== "dept_head") {
      return validationFail({
        head_user_id: "Choose an active department head.",
      });
    }
    headUserId = head.id;
  }
  const now = new Date().toISOString();
  const created: Department = {
    id: crypto.randomUUID(),
    name: input.name,
    code: input.code,
    head_user_id: headUserId,
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  db.departments.push(created);
  if (headUserId) {
    const head = db.users.find((item) => item.id === headUserId);
    if (head) {
      head.department_id = created.id;
      head.updated_at = now;
    }
  }
  pushAudit(db, user, "department.created", "departments", created.id, {
    name: created.name,
    code: created.code,
  });
  saveMockDatabase(db);
  return ok(toDepartmentWithRelations(db, created), 201);
}

function handleUpdateDepartment(
  context: FeatureRequestContext,
  departmentId: string,
): MockHandlerResponse {
  const { request, db, user } = context;
  const target = db.departments.find((item) => item.id === departmentId);
  if (!target) return fail(404, "NOT_FOUND", "Department not found.");
  const parsed = updateDepartmentPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;

  if (
    input.code &&
    db.departments.some(
      (department) =>
        department.id !== target.id && department.code.toLowerCase() === input.code!.toLowerCase(),
    )
  ) {
    return fail(409, "CONFLICT", "A department with this code already exists.", {
      code: "Code is already in use",
    });
  }
  if (input.head_user_id) {
    const head = db.users.find((item) => item.id === input.head_user_id);
    if (!head || !head.is_active || head.role !== "dept_head") {
      return validationFail({ head_user_id: "Choose an active department head." });
    }
  }
  if (input.is_active === false && target.is_active) {
    const activeUsers = db.users.filter(
      (item) => item.department_id === target.id && item.is_active,
    ).length;
    const activeLines = db.production_lines.filter(
      (line) => line.department_id === target.id && line.is_active,
    ).length;
    const openOrders = db.production_orders.filter(
      (order) =>
        order.department_id === target.id &&
        (order.status === "pending" || order.status === "in_progress"),
    ).length;
    if (activeUsers > 0 || activeLines > 0 || openOrders > 0) {
      return fail(
        409,
        "CONFLICT",
        "Cannot deactivate this department while it has active users, active production lines, or open orders.",
      );
    }
  }

  const previousName = target.name;
  const previousCode = target.code;
  const previousActive = target.is_active;
  if (input.name !== undefined) target.name = input.name;
  if (input.code !== undefined) target.code = input.code;
  if (input.head_user_id !== undefined) target.head_user_id = input.head_user_id;
  if (input.is_active !== undefined) target.is_active = input.is_active;
  target.updated_at = new Date().toISOString();
  if (input.head_user_id) {
    const head = db.users.find((item) => item.id === input.head_user_id);
    if (head) {
      head.department_id = target.id;
      head.updated_at = target.updated_at;
    }
  }
  pushAudit(db, user, "department.updated", "departments", target.id, {
    name: target.name,
    code: target.code,
    previous_name: previousName,
    previous_code: previousCode,
    previous_is_active: previousActive,
    is_active: target.is_active,
  });
  saveMockDatabase(db);
  return ok(toDepartmentWithRelations(db, target));
}

function handleCreateLine({ request, db, user }: FeatureRequestContext): MockHandlerResponse {
  const parsed = createProductionLinePayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;
  const department = db.departments.find((item) => item.id === input.department_id);
  if (!department || !department.is_active) {
    return validationFail({ department_id: "Choose an active department." });
  }
  if (db.production_lines.some((line) => line.code.toLowerCase() === input.code.toLowerCase())) {
    return fail(409, "CONFLICT", "A production line with this code already exists.", {
      code: "Code is already in use",
    });
  }
  let supervisorId: string | null = null;
  if (input.supervisor_id) {
    const supervisor = db.users.find((item) => item.id === input.supervisor_id);
    if (
      !supervisor ||
      !supervisor.is_active ||
      supervisor.role !== "supervisor" ||
      supervisor.department_id !== input.department_id
    ) {
      return validationFail({
        supervisor_id: "Choose an active supervisor in this department.",
      });
    }
    supervisorId = supervisor.id;
  }
  const now = new Date().toISOString();
  const created: ProductionLine = {
    id: crypto.randomUUID(),
    department_id: input.department_id,
    name: input.name,
    code: input.code,
    shift_pattern: input.shift_pattern,
    supervisor_id: supervisorId,
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  db.production_lines.push(created);
  pushAudit(db, user, "line.created", "production_lines", created.id, {
    name: created.name,
    code: created.code,
    department_id: created.department_id,
  });
  saveMockDatabase(db);
  return ok(toLineWithRelations(db, created), 201);
}

function handleUpdateLine(context: FeatureRequestContext, lineId: string): MockHandlerResponse {
  const { request, db, user } = context;
  const target = db.production_lines.find((item) => item.id === lineId);
  if (!target) return fail(404, "NOT_FOUND", "Production line not found.");
  const parsed = updateProductionLinePayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;

  const nextDepartmentId = input.department_id ?? target.department_id;
  const department = db.departments.find((item) => item.id === nextDepartmentId);
  if (!department || (nextDepartmentId !== target.department_id && !department.is_active)) {
    return validationFail({ department_id: "Choose an active department." });
  }
  if (
    input.code &&
    db.production_lines.some(
      (line) => line.id !== target.id && line.code.toLowerCase() === input.code!.toLowerCase(),
    )
  ) {
    return fail(409, "CONFLICT", "A production line with this code already exists.", {
      code: "Code is already in use",
    });
  }
  const nextSupervisorId =
    input.supervisor_id !== undefined ? input.supervisor_id : target.supervisor_id;
  if (nextSupervisorId) {
    const supervisor = db.users.find((item) => item.id === nextSupervisorId);
    if (
      !supervisor ||
      !supervisor.is_active ||
      supervisor.role !== "supervisor" ||
      supervisor.department_id !== nextDepartmentId
    ) {
      return validationFail({
        supervisor_id: "Choose an active supervisor in this department.",
      });
    }
  }
  if (input.is_active === false && target.is_active) {
    const openAssignments = db.production_assignments.filter(
      (assignment) => assignment.line_id === target.id && assignment.status === "assigned",
    ).length;
    const openOrders = db.production_orders.filter(
      (order) =>
        order.line_id === target.id &&
        (order.status === "pending" || order.status === "in_progress"),
    ).length;
    if (openAssignments > 0 || openOrders > 0) {
      return fail(
        409,
        "CONFLICT",
        "Cannot deactivate this line while it has open assignments or open orders.",
      );
    }
  }

  if (input.name !== undefined) target.name = input.name;
  if (input.code !== undefined) target.code = input.code;
  target.department_id = nextDepartmentId;
  target.supervisor_id = nextSupervisorId;
  if (input.shift_pattern !== undefined) target.shift_pattern = input.shift_pattern;
  if (input.is_active !== undefined) target.is_active = input.is_active;
  target.updated_at = new Date().toISOString();
  pushAudit(db, user, "line.updated", "production_lines", target.id, {
    name: target.name,
    code: target.code,
    department_id: target.department_id,
    is_active: target.is_active,
  });
  saveMockDatabase(db);
  return ok(toLineWithRelations(db, target));
}

function handleCreateSku({ request, db, user }: FeatureRequestContext): MockHandlerResponse {
  const parsed = createSkuPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;
  const department = db.departments.find((item) => item.id === input.department_id);
  if (!department || !department.is_active) {
    return validationFail({ department_id: "Choose an active department." });
  }
  if (db.products_skus.some((sku) => sku.code.toLowerCase() === input.code.toLowerCase())) {
    return fail(409, "CONFLICT", "A SKU with this code already exists.", {
      code: "Code is already in use",
    });
  }
  const now = new Date().toISOString();
  const created: ProductSku = {
    id: crypto.randomUUID(),
    code: input.code,
    name: input.name,
    unit: input.unit,
    department_id: input.department_id,
    default_daily_target: input.default_daily_target,
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  db.products_skus.push(created);
  pushAudit(db, user, "sku.created", "products_skus", created.id, {
    name: created.name,
    code: created.code,
    department_id: created.department_id,
    default_daily_target: created.default_daily_target,
  });
  saveMockDatabase(db);
  return ok(toSkuWithRelations(db, created), 201);
}

function handleUpdateSku(context: FeatureRequestContext, skuId: string): MockHandlerResponse {
  const { request, db, user } = context;
  const target = db.products_skus.find((item) => item.id === skuId);
  if (!target) return fail(404, "NOT_FOUND", "SKU not found.");
  const parsed = updateSkuPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const input = parsed.data;

  const nextDepartmentId = input.department_id ?? target.department_id;
  const department = db.departments.find((item) => item.id === nextDepartmentId);
  if (!department || (nextDepartmentId !== target.department_id && !department.is_active)) {
    return validationFail({ department_id: "Choose an active department." });
  }
  if (
    input.code &&
    db.products_skus.some(
      (sku) => sku.id !== target.id && sku.code.toLowerCase() === input.code!.toLowerCase(),
    )
  ) {
    return fail(409, "CONFLICT", "A SKU with this code already exists.", {
      code: "Code is already in use",
    });
  }
  if (input.is_active === false && target.is_active) {
    const openOrders = db.production_orders.filter(
      (order) =>
        order.sku_id === target.id &&
        (order.status === "pending" || order.status === "in_progress"),
    ).length;
    if (openOrders > 0) {
      return fail(409, "CONFLICT", "Cannot deactivate this SKU while it has open orders.");
    }
  }

  if (input.code !== undefined) target.code = input.code;
  if (input.name !== undefined) target.name = input.name;
  if (input.unit !== undefined) target.unit = input.unit;
  target.department_id = nextDepartmentId;
  if (input.default_daily_target !== undefined) {
    target.default_daily_target = input.default_daily_target;
  }
  if (input.is_active !== undefined) target.is_active = input.is_active;
  target.updated_at = new Date().toISOString();
  pushAudit(db, user, "sku.updated", "products_skus", target.id, {
    name: target.name,
    code: target.code,
    department_id: target.department_id,
    is_active: target.is_active,
  });
  saveMockDatabase(db);
  return ok(toSkuWithRelations(db, target));
}

function handleAuditLogs({ request, db, user }: FeatureRequestContext): MockHandlerResponse {
  const forbidden = requireAdmin(user);
  if (forbidden) return forbidden;
  const { page, pageSize } = parsePagination(request, 20);
  const actorId = queryValue(request, "actor_id");
  const role = queryValue(request, "actor_role") as RoleKey | undefined;
  const action = queryValue(request, "action");
  const tableName = queryValue(request, "table_name");
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  const search = queryValue(request, "search");
  const sort = queryValue(request, "sort") ?? "created_at";
  const order = queryValue(request, "order") === "asc" ? "asc" : "desc";

  if (dateFrom && !isValidDateOnly(dateFrom)) {
    return validationFail({ date_from: "Enter a valid start date." });
  }
  if (dateTo && !isValidDateOnly(dateTo)) {
    return validationFail({ date_to: "Enter a valid end date." });
  }
  if (dateFrom && dateTo && dateFrom > dateTo) {
    return validationFail({ date_from: "Start date must be on or before the end date." });
  }

  let logs = db.audit_logs.map(formatAuditLog);
  if (actorId) logs = logs.filter((log) => log.actor_id === actorId);
  if (role && (ROLE_KEYS as readonly string[]).includes(role)) {
    logs = logs.filter((log) => log.actor_role === role);
  }
  if (action) {
    const lowered = action.toLowerCase();
    logs = logs.filter((log) => log.action.toLowerCase().startsWith(lowered));
  }
  if (tableName) logs = logs.filter((log) => log.table_name === tableName);
  if (dateFrom) {
    logs = logs.filter((log) => toPlantDateOnly(log.created_at) >= dateFrom);
  }
  if (dateTo) {
    logs = logs.filter((log) => toPlantDateOnly(log.created_at) <= dateTo);
  }
  if (search) {
    logs = logs.filter(
      (log) =>
        includesInsensitive(log.actor_name, search) ||
        includesInsensitive(log.action, search) ||
        includesInsensitive(log.table_name, search) ||
        includesInsensitive(log.target_id, search) ||
        includesInsensitive(log.summary, search),
    );
  }

  const sortKey = ["created_at", "actor_name", "action", "table_name"].includes(sort)
    ? sort
    : "created_at";
  const direction = order === "asc" ? 1 : -1;
  logs.sort((a, b) => {
    const comparison = String(a[sortKey as keyof AuditLogView]).localeCompare(
      String(b[sortKey as keyof AuditLogView]),
    );
    return comparison !== 0 ? comparison * direction : b.created_at.localeCompare(a.created_at);
  });
  return ok(paginate(logs, page, pageSize));
}

export function isAdminRoute(method: string, path: string): boolean {
  if (method === "GET" && (path === "/admin/summary" || path === "/audit-logs")) return true;
  if (method === "POST" && path === "/users") return true;
  if (method === "GET" && /^\/users\/[^/]+$/.test(path)) return true;
  if (method === "PATCH" && /^\/users\/[^/]+$/.test(path)) return true;
  if (method === "POST" && /^\/users\/[^/]+\/(deactivate|reactivate|reset-password)$/.test(path)) {
    return true;
  }
  if (method === "GET" && /^\/users\/[^/]+\/activity$/.test(path)) return true;
  if (
    method === "POST" &&
    (path === "/departments" || path === "/production-lines" || path === "/skus")
  ) {
    return true;
  }
  if (method === "PATCH" && /^\/(departments|production-lines|skus)\/[^/]+$/.test(path)) {
    return true;
  }
  return false;
}

export function handleAdminRequest(context: FeatureRequestContext): MockHandlerResponse {
  const { request, user } = context;
  const forbidden = requireAdmin(user);
  if (forbidden) return forbidden;
  const method = request.method.toUpperCase();
  const path = request.path;

  if (method === "GET" && path === "/admin/summary") return handleAdminSummary(context);
  if (method === "GET" && path === "/audit-logs") return handleAuditLogs(context);

  if (method === "POST" && path === "/users") return handleCreateUser(context);
  const userMatch = path.match(/^\/users\/([^/]+)$/);
  if (userMatch) {
    const userId = decodePathSegment(userMatch[1]);
    if (method === "GET") return handleGetUser(context, userId);
    if (method === "PATCH") return handleUpdateUser(context, userId);
  }
  const userActionMatch = path.match(/^\/users\/([^/]+)\/(deactivate|reactivate|reset-password)$/);
  if (method === "POST" && userActionMatch) {
    const userId = decodePathSegment(userActionMatch[1]);
    if (userActionMatch[2] === "deactivate") return handleDeactivateUser(context, userId);
    if (userActionMatch[2] === "reactivate") return handleReactivateUser(context, userId);
    return handleResetUserPassword(context, userId);
  }
  const userActivityMatch = path.match(/^\/users\/([^/]+)\/activity$/);
  if (method === "GET" && userActivityMatch) {
    return handleUserActivity(context, decodePathSegment(userActivityMatch[1]));
  }

  if (method === "POST" && path === "/departments") return handleCreateDepartment(context);
  const departmentMatch = path.match(/^\/departments\/([^/]+)$/);
  if (method === "PATCH" && departmentMatch) {
    return handleUpdateDepartment(context, decodePathSegment(departmentMatch[1]));
  }
  if (method === "POST" && path === "/production-lines") return handleCreateLine(context);
  const lineMatch = path.match(/^\/production-lines\/([^/]+)$/);
  if (method === "PATCH" && lineMatch) {
    return handleUpdateLine(context, decodePathSegment(lineMatch[1]));
  }
  if (method === "POST" && path === "/skus") return handleCreateSku(context);
  const skuMatch = path.match(/^\/skus\/([^/]+)$/);
  if (method === "PATCH" && skuMatch) {
    return handleUpdateSku(context, decodePathSegment(skuMatch[1]));
  }

  return fail(404, "NOT_FOUND", "This admin mock endpoint does not exist.");
}
