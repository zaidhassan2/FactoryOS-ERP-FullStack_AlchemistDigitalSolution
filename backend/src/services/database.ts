import pg from "pg";
import type {
  AppDatabase,
  BackendResponse,
  FailedLoginAttempt,
} from "./database-types";
import type {
  AttendanceRecord,
  AuditLog,
  Department,
  DispatchLog,
  InventoryItem,
  LineIssue,
  MaterialRequest,
  ProductSku,
  ProductionAssignment,
  ProductionLine,
  ProductionOrder,
  QcInspection,
  StockMovement,
  User,
  WorkAndOutputLog,
} from "../types/domain";

export type { AppDatabase, BackendRequest, BackendResponse, FailedLoginAttempt } from "./database-types";

pg.types.setTypeParser(1082, (value: string) => value);
pg.types.setTypeParser(1184, (value: string) => new Date(value).toISOString());

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for backend database access.");
  }
  const useSsl =
    process.env.DATABASE_SSL === "true" || /[?&]sslmode=require\b/.test(connectionString);
  pool = new pg.Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
  return pool;
}

export async function queryDatabase<T extends pg.QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  return getPool().query<T>(text, values);
}

async function loadRows<T>(client: pg.PoolClient, sql: string): Promise<T[]> {
  const result = await client.query(sql);
  return result.rows as T[];
}

export async function loadDatabase(client: pg.PoolClient): Promise<AppDatabase> {
  const [
    departments,
    userRows,
    production_lines,
    products_skus,
    inventory_items,
    production_orders,
    production_assignments,
    work_and_output_logs,
    qc_inspections,
    material_requests,
    attendance_records,
    line_issues,
    dispatch_logs,
    stock_movements,
    audit_logs,
    failedRows,
  ] = [
    await loadRows<Department>(
      client,
      "SELECT id, name, code, head_user_id, is_active, created_at, updated_at FROM departments ORDER BY created_at, id",
    ),
    await loadRows<User & { password_hash: string }>(
      client,
      "SELECT id, full_name, email, role, department_id, line_id, supervisor_id, shift, is_active, must_change_password, last_login_at, created_at, updated_at, password_hash FROM users ORDER BY created_at, id",
    ),
    await loadRows<ProductionLine>(
      client,
      "SELECT id, department_id, name, code, shift_pattern, supervisor_id, is_active, created_at, updated_at FROM production_lines ORDER BY created_at, id",
    ),
    await loadRows<ProductSku>(
      client,
      "SELECT id, code, name, unit, department_id, default_daily_target, is_active, created_at, updated_at FROM products_skus ORDER BY created_at, id",
    ),
    await loadRows<InventoryItem>(
      client,
      "SELECT id, item_type, sku_id, name, code, unit, quantity_on_hand, reorder_level, location, updated_at FROM inventory_items ORDER BY updated_at, id",
    ),
    await loadRows<ProductionOrder>(
      client,
      "SELECT id, order_number, sku_id, department_id, line_id, supervisor_id, batch_code, target_quantity, due_date, status, cancel_reason, created_by, created_at, updated_at, completed_at FROM production_orders ORDER BY created_at, id",
    ),
    await loadRows<ProductionAssignment>(
      client,
      "SELECT id, production_order_id, worker_id, line_id, unit_target, status, assigned_by, assigned_at, completed_at FROM production_assignments ORDER BY assigned_at, id",
    ),
    await loadRows<WorkAndOutputLog>(
      client,
      "SELECT id, production_order_id, assignment_id, worker_id, line_id, sku_id, batch_code, work_date, hours_worked, target_quantity, units_completed, notes, status, rejection_reason, submitted_at, reviewed_by, reviewed_at, created_at FROM work_and_output_logs ORDER BY created_at, id",
    ),
    await loadRows<QcInspection>(
      client,
      "SELECT id, work_log_id, production_order_id, batch_code, sku_id, submitted_units, passed_units, defective_units, defect_reason, defect_notes, result, inspector_id, inspected_at, received_into_stock, created_at FROM qc_inspections ORDER BY inspected_at, id",
    ),
    await loadRows<MaterialRequest>(
      client,
      "SELECT id, production_order_id, inventory_item_id, requested_by, line_id, quantity_requested, quantity_issued, status, rejection_reason, notes, created_at, updated_at, decided_by FROM material_requests ORDER BY created_at, id",
    ),
    await loadRows<AttendanceRecord>(
      client,
      "SELECT id, user_id, work_date, clock_in, clock_out, break_minutes, source, notes, created_at, updated_at FROM attendance_records ORDER BY created_at, id",
    ),
    await loadRows<LineIssue>(
      client,
      "SELECT id, line_id, production_order_id, issue_type, severity, title, notes, status, escalated, escalation_note, escalated_at, resolution_note, reported_by, resolved_by, created_at, resolved_at FROM line_issues ORDER BY created_at, id",
    ),
    await loadRows<DispatchLog>(
      client,
      "SELECT id, inventory_item_id, sku_id, quantity, destination, reference, notes, dispatched_at, recorded_by, created_at FROM dispatch_logs ORDER BY created_at, id",
    ),
    await loadRows<StockMovement>(
      client,
      "SELECT id, inventory_item_id, movement_type, quantity, reference_type, reference_id, batch_code, notes, recorded_by, created_at FROM stock_movements ORDER BY created_at, id",
    ),
    await loadRows<AuditLog>(
      client,
      "SELECT id, actor_id, actor_name, actor_role, action, table_name, target_id, details, created_at FROM audit_logs ORDER BY created_at, id",
    ),
    await loadRows<{ id: string; email: string; attempted_at: string }>(
      client,
      "SELECT id, email, attempted_at FROM login_attempts WHERE success = false ORDER BY attempted_at, id",
    ),
  ];

  const passwords: Record<string, string> = {};
  const users: User[] = [];
  for (const row of userRows) {
    const { password_hash, ...user } = row;
    passwords[user.id] = password_hash;
    users.push(user);
  }
  const failed_login_attempts: FailedLoginAttempt[] = failedRows.map((row) => ({
    id: row.id,
    email: row.email,
    attempted_at: row.attempted_at,
  }));

  return {
    departments,
    users,
    production_lines,
    products_skus,
    inventory_items,
    production_orders,
    work_and_output_logs,
    qc_inspections,
    stock_movements,
    audit_logs,
    production_assignments,
    attendance_records,
    material_requests,
    line_issues,
    dispatch_logs,
    failed_login_attempts,
    passwords,
  };
}

interface TableConfig {
  table: string;
  key: keyof AppDatabase;
  columns: readonly string[];
  jsonColumns?: readonly string[];
}

const TABLES: readonly TableConfig[] = [
  {
    table: "departments",
    key: "departments",
    columns: ["id", "name", "code", "head_user_id", "is_active", "created_at", "updated_at"],
  },
  {
    table: "users",
    key: "users",
    columns: [
      "id",
      "full_name",
      "email",
      "role",
      "department_id",
      "line_id",
      "supervisor_id",
      "shift",
      "is_active",
      "must_change_password",
      "last_login_at",
      "created_at",
      "updated_at",
      "password_hash",
    ],
  },
  {
    table: "production_lines",
    key: "production_lines",
    columns: [
      "id",
      "department_id",
      "name",
      "code",
      "shift_pattern",
      "supervisor_id",
      "is_active",
      "created_at",
      "updated_at",
    ],
  },
  {
    table: "products_skus",
    key: "products_skus",
    columns: [
      "id",
      "code",
      "name",
      "unit",
      "department_id",
      "default_daily_target",
      "is_active",
      "created_at",
      "updated_at",
    ],
  },
  {
    table: "inventory_items",
    key: "inventory_items",
    columns: [
      "id",
      "item_type",
      "sku_id",
      "name",
      "code",
      "unit",
      "quantity_on_hand",
      "reorder_level",
      "location",
      "updated_at",
    ],
  },
  {
    table: "production_orders",
    key: "production_orders",
    columns: [
      "id",
      "order_number",
      "sku_id",
      "department_id",
      "line_id",
      "supervisor_id",
      "batch_code",
      "target_quantity",
      "due_date",
      "status",
      "cancel_reason",
      "created_by",
      "created_at",
      "updated_at",
      "completed_at",
    ],
  },
  {
    table: "production_assignments",
    key: "production_assignments",
    columns: [
      "id",
      "production_order_id",
      "worker_id",
      "line_id",
      "unit_target",
      "status",
      "assigned_by",
      "assigned_at",
      "completed_at",
    ],
  },
  {
    table: "work_and_output_logs",
    key: "work_and_output_logs",
    columns: [
      "id",
      "production_order_id",
      "assignment_id",
      "worker_id",
      "line_id",
      "sku_id",
      "batch_code",
      "work_date",
      "hours_worked",
      "target_quantity",
      "units_completed",
      "notes",
      "status",
      "rejection_reason",
      "submitted_at",
      "reviewed_by",
      "reviewed_at",
      "created_at",
    ],
  },
  {
    table: "qc_inspections",
    key: "qc_inspections",
    columns: [
      "id",
      "work_log_id",
      "production_order_id",
      "batch_code",
      "sku_id",
      "submitted_units",
      "passed_units",
      "defective_units",
      "defect_reason",
      "defect_notes",
      "result",
      "inspector_id",
      "inspected_at",
      "received_into_stock",
      "created_at",
    ],
  },
  {
    table: "material_requests",
    key: "material_requests",
    columns: [
      "id",
      "production_order_id",
      "inventory_item_id",
      "requested_by",
      "line_id",
      "quantity_requested",
      "quantity_issued",
      "status",
      "rejection_reason",
      "notes",
      "created_at",
      "updated_at",
      "decided_by",
    ],
  },
  {
    table: "attendance_records",
    key: "attendance_records",
    columns: [
      "id",
      "user_id",
      "work_date",
      "clock_in",
      "clock_out",
      "break_minutes",
      "source",
      "notes",
      "created_at",
      "updated_at",
    ],
  },
  {
    table: "line_issues",
    key: "line_issues",
    columns: [
      "id",
      "line_id",
      "production_order_id",
      "issue_type",
      "severity",
      "title",
      "notes",
      "status",
      "escalated",
      "escalation_note",
      "escalated_at",
      "resolution_note",
      "reported_by",
      "resolved_by",
      "created_at",
      "resolved_at",
    ],
  },
  {
    table: "dispatch_logs",
    key: "dispatch_logs",
    columns: [
      "id",
      "inventory_item_id",
      "sku_id",
      "quantity",
      "destination",
      "reference",
      "notes",
      "dispatched_at",
      "recorded_by",
      "created_at",
    ],
  },
  {
    table: "stock_movements",
    key: "stock_movements",
    columns: [
      "id",
      "inventory_item_id",
      "movement_type",
      "quantity",
      "reference_type",
      "reference_id",
      "batch_code",
      "notes",
      "recorded_by",
      "created_at",
    ],
  },
  {
    table: "audit_logs",
    key: "audit_logs",
    columns: [
      "id",
      "actor_id",
      "actor_name",
      "actor_role",
      "action",
      "table_name",
      "target_id",
      "details",
      "created_at",
    ],
    jsonColumns: ["details"],
  },
];

function rowRecord(row: unknown): Record<string, unknown> {
  return row as Record<string, unknown>;
}

function rowsEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

async function persistDatabase(
  client: pg.PoolClient,
  db: AppDatabase,
  baseline: AppDatabase,
): Promise<void> {
  for (const config of TABLES) {
    const originalRows = baseline[config.key] as unknown[];
    const originalById = new Map<string, unknown>();
    for (const row of originalRows) {
      const record = rowRecord(row);
      originalById.set(String(record.id), row);
    }

    const currentRows = db[config.key] as unknown[];
    for (const row of currentRows) {
      const record = rowRecord(row);
      const id = String(record.id);
      const previous = originalById.get(id);
      if (previous !== undefined && rowsEqual(previous, row)) continue;

      const values: unknown[] = [];
      const formattedColumns: string[] = [];
      for (const column of config.columns) {
        let value: unknown;
        if (config.table === "users" && column === "password_hash") {
          value = db.passwords[id];
          if (typeof value !== "string" || value.length === 0) {
            throw new Error(`Missing password hash for user ${id}`);
          }
        } else {
          value = record[column];
        }
        if (value === undefined) value = null;
        if (config.jsonColumns?.includes(column)) {
          value = JSON.stringify(value ?? {});
          formattedColumns.push(`${column}::jsonb`);
        } else {
          formattedColumns.push(column);
        }
        values.push(value);
      }

      const placeholders = values.map((_, index) =>
        config.jsonColumns?.some((column) => column === config.columns[index])
          ? `$${index + 1}::jsonb`
          : `$${index + 1}`,
      );
      const updateColumns = config.columns.filter((column) => column !== "id");
      const conflictAction =
        updateColumns.length > 0
          ? `DO UPDATE SET ${updateColumns.map((column) => `${column} = EXCLUDED.${column}`).join(", ")}`
          : "DO NOTHING";
      const sql = `INSERT INTO ${config.table} (${config.columns.join(", ")}) VALUES (${placeholders.join(", ")}) ON CONFLICT (id) ${conflictAction}`;
      await client.query(sql, values);
    }
  }

  for (const user of db.users) {
    const previous = baseline.users.find((item) => item.id === user.id);
    const passwordChanged =
      !previous || baseline.passwords[user.id] !== db.passwords[user.id];
    const deactivated = previous?.is_active === true && user.is_active === false;
    if (previous && (passwordChanged || deactivated)) {
      await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
    }
  }
}

export async function runDatabaseRequest(
  handler: (db: AppDatabase) => BackendResponse,
): Promise<BackendResponse> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
      const db = await loadDatabase(client);
      const baseline = structuredClone(db);
      const response = handler(db);
      if (response.status < 400) {
        await persistDatabase(client, db, baseline);
      }
      await client.query("COMMIT");
      return response;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      lastError = error;
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code?: unknown }).code)
          : "";
      if (code === "40001" && attempt < 2) {
        continue;
      }
      throw error;
    } finally {
      client.release();
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Database transaction failed.");
}
