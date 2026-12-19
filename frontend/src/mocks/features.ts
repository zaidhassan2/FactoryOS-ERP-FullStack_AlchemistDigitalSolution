import type {
  MockDatabase,
  MockHandlerRequest,
  MockHandlerResponse,
} from "@/mocks/types";
import { saveMockDatabase } from "@/mocks/store";
import { isValidDateOnly, todayDateOnly } from "@/lib/dates";
import {
  createOrderPayloadSchema,
  orderStatusPayloadSchema,
} from "@/lib/validation/orders";
import type {
  BatchPreviewResponse,
  CreateOrderRequest,
  Paginated,
  UpdateOrderStatusRequest,
} from "@/types/api";
import type {
  AuditLog,
  Department,
  DepartmentWithRelations,
  MaterialRequestStatus,
  MaterialRequestWithRelations,
  OrderStatus,
  OrderStatusHistoryEntry,
  ProductSku,
  ProductSkuWithRelations,
  ProductionLine,
  ProductionLineWithRelations,
  ProductionOrder,
  ProductionOrderDetail,
  ProductionOrderWithRelations,
  PublicUserSummary,
  QcInspection,
  QcInspectionWithRelations,
  QcResult,
  RoleKey,
  StockMovement,
  StockMovementWithRelations,
  User,
  UserWithRelations,
  WorkAndOutputLog,
  WorkLogStatus,
  WorkLogWithRelations,
} from "@/types/domain";

export interface FeatureRequestContext {
  request: MockHandlerRequest;
  db: MockDatabase;
  user: User;
}

const ORDER_VIEW_ROLES: readonly RoleKey[] = [
  "admin",
  "dept_head",
  "supervisor",
  "plant_manager",
];
const ORDER_CREATE_ROLES: readonly RoleKey[] = ["admin", "dept_head"];
const ORDER_STATUS_ROLES: readonly RoleKey[] = ["admin", "dept_head"];
const USER_LIST_ROLES: readonly RoleKey[] = [
  "admin",
  "dept_head",
  "supervisor",
  "plant_manager",
];
const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "in_progress",
  "completed",
  "cancelled",
];
const WORK_LOG_STATUSES: readonly WorkLogStatus[] = [
  "submitted",
  "approved",
  "rejected",
];
const MATERIAL_REQUEST_STATUSES: readonly MaterialRequestStatus[] = [
  "requested",
  "approved",
  "issued",
  "rejected",
];
const QC_RESULTS: readonly QcResult[] = [
  "passed",
  "hold_for_rework",
  "rejected",
];
const ORDER_SORT_FIELDS = [
  "created_at",
  "due_date",
  "batch_code",
  "status",
] as const;
type OrderSortField = (typeof ORDER_SORT_FIELDS)[number];
const ORDER_DATE_FIELDS = ["created_at", "due_date"] as const;
type OrderDateField = (typeof ORDER_DATE_FIELDS)[number];

const ORDER_STATUS_RANK: Record<OrderStatus, number> = {
  pending: 0,
  in_progress: 1,
  completed: 2,
  cancelled: 3,
};

/**
 * Fabrication's seeded order history uses the BTC prefix; keep server-generated
 * previews aligned with those existing batches. Other departments use their
 * department code (ASM, PKG).
 */
const BATCH_PREFIX_OVERRIDES: Record<string, string> = {
  FAB: "BTC",
};

function ok<T>(body: T, status = 200): MockHandlerResponse {
  return { status, body };
}

function fail(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>
): MockHandlerResponse {
  return {
    status,
    body: {
      error: {
        code,
        message,
        field_errors: fieldErrors,
      },
    },
  };
}

function validationFail(
  fieldErrors: Record<string, string>,
  message = "Check the highlighted fields."
): MockHandlerResponse {
  return fail(422, "VALIDATION_ERROR", message, fieldErrors);
}

function zonedFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

function queryValue(
  request: MockHandlerRequest,
  key: string
): string | undefined {
  const raw = request.query?.[key];
  if (raw === undefined || raw === null) return undefined;
  const value = String(raw).trim();
  return value.length > 0 ? value : undefined;
}

function parsePagination(
  request: MockHandlerRequest,
  defaultPageSize = 20
): { page: number; pageSize: number } {
  const rawPage = queryValue(request, "page");
  const rawPageSize = queryValue(request, "page_size");
  const parsedPage = rawPage ? Number(rawPage) : 1;
  const parsedPageSize = rawPageSize ? Number(rawPageSize) : defaultPageSize;
  const page =
    Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  let pageSize =
    Number.isInteger(parsedPageSize) && parsedPageSize >= 1
      ? parsedPageSize
      : defaultPageSize;
  if (pageSize > 100) pageSize = 100;
  return { page, pageSize };
}

function paginate<T>(
  items: T[],
  page: number,
  pageSize: number
): Paginated<T> {
  const total = items.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    page_size: pageSize,
    total,
    total_pages: totalPages,
  };
}

function includesInsensitive(value: string | null | undefined, query: string): boolean {
  return (value ?? "").toLowerCase().includes(query.toLowerCase());
}

function toPublicUserSummary(user: User | undefined): PublicUserSummary | null {
  if (!user) return null;
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
  };
}

function toUserWithRelations(db: MockDatabase, user: User): UserWithRelations {
  const department = user.department_id
    ? db.departments.find((item) => item.id === user.department_id)
    : undefined;
  const line = user.line_id
    ? db.production_lines.find((item) => item.id === user.line_id)
    : undefined;
  const supervisor = user.supervisor_id
    ? db.users.find((item) => item.id === user.supervisor_id)
    : undefined;
  return {
    ...user,
    department_name: department?.name ?? null,
    line_name: line?.name ?? null,
    supervisor_name: supervisor?.full_name ?? null,
    avatar_src: null,
  };
}

function toDepartmentWithRelations(
  db: MockDatabase,
  department: Department
): DepartmentWithRelations {
  const head = department.head_user_id
    ? db.users.find((item) => item.id === department.head_user_id)
    : undefined;
  return {
    ...department,
    head_user: toPublicUserSummary(head),
    line_count: db.production_lines.filter(
      (line) => line.department_id === department.id
    ).length,
    active_order_count: db.production_orders.filter(
      (order) =>
        order.department_id === department.id &&
        (order.status === "pending" || order.status === "in_progress")
    ).length,
  };
}

function toLineWithRelations(
  db: MockDatabase,
  line: ProductionLine
): ProductionLineWithRelations {
  const department = db.departments.find(
    (item) => item.id === line.department_id
  );
  const supervisor = line.supervisor_id
    ? db.users.find((item) => item.id === line.supervisor_id)
    : undefined;
  return {
    ...line,
    department_name: department?.name ?? "Unassigned",
    supervisor_name: supervisor?.full_name ?? null,
    worker_count: db.users.filter(
      (user) =>
        user.line_id === line.id && user.role === "worker" && user.is_active
    ).length,
  };
}

function toSkuWithRelations(
  db: MockDatabase,
  sku: ProductSku
): ProductSkuWithRelations {
  const department = db.departments.find(
    (item) => item.id === sku.department_id
  );
  return {
    ...sku,
    department_name: department?.name ?? "Unassigned",
  };
}

function computeCompletedQuantity(db: MockDatabase, orderId: string): number {
  const logs = db.work_and_output_logs.filter(
    (log) => log.production_order_id === orderId
  );
  const inspections = db.qc_inspections.filter(
    (inspection) => inspection.production_order_id === orderId
  );
  const inspectedLogIds = new Set<string>();
  let completed = 0;

  for (const log of logs) {
    if (log.status !== "approved") continue;
    inspectedLogIds.add(log.id);
    const inspection = inspections
      .slice()
      .reverse()
      .find((item) => item.work_log_id === log.id);
    if (inspection) {
      if (inspection.result === "passed") completed += inspection.passed_units;
    } else {
      completed += log.units_completed;
    }
  }

  for (const inspection of inspections) {
    if (
      inspection.result === "passed" &&
      !inspectedLogIds.has(inspection.work_log_id)
    ) {
      completed += inspection.passed_units;
    }
  }

  return completed;
}

function toOrderWithRelations(
  db: MockDatabase,
  order: ProductionOrder
): ProductionOrderWithRelations {
  const sku = db.products_skus.find((item) => item.id === order.sku_id);
  const department = db.departments.find(
    (item) => item.id === order.department_id
  );
  const line = db.production_lines.find((item) => item.id === order.line_id);
  const supervisor = db.users.find((item) => item.id === order.supervisor_id);
  const creator = db.users.find((item) => item.id === order.created_by);
  const fallbackSku: ProductSku = {
    id: order.sku_id,
    code: "—",
    name: "Unknown SKU",
    unit: "pcs",
    department_id: order.department_id,
    default_daily_target: 0,
    is_active: false,
    created_at: order.created_at,
    updated_at: order.updated_at,
  };
  return {
    ...order,
    sku: sku ?? fallbackSku,
    department_name: department?.name ?? "Unassigned",
    line_name: line?.name ?? "Unassigned",
    supervisor_name: supervisor?.full_name ?? "Unassigned",
    creator_name: creator?.full_name ?? "Unknown",
    completed_quantity: computeCompletedQuantity(db, order.id),
  };
}

function toWorkLogWithRelations(
  db: MockDatabase,
  log: WorkAndOutputLog
): WorkLogWithRelations {
  const worker = db.users.find((item) => item.id === log.worker_id);
  const reviewer = log.reviewed_by
    ? db.users.find((item) => item.id === log.reviewed_by)
    : undefined;
  const sku = db.products_skus.find((item) => item.id === log.sku_id);
  const order = db.production_orders.find(
    (item) => item.id === log.production_order_id
  );
  return {
    ...log,
    worker_name: worker?.full_name ?? "Unknown worker",
    reviewer_name: reviewer?.full_name ?? null,
    sku_name: sku?.name ?? "Unknown SKU",
    order_number: order?.order_number ?? "—",
  };
}

function toQcInspectionWithRelations(
  db: MockDatabase,
  inspection: QcInspection
): QcInspectionWithRelations {
  const inspector = db.users.find(
    (item) => item.id === inspection.inspector_id
  );
  const sku = db.products_skus.find((item) => item.id === inspection.sku_id);
  return {
    ...inspection,
    inspector_name: inspector?.full_name ?? "Unknown inspector",
    sku_name: sku?.name ?? "Unknown SKU",
  };
}

function toStockMovementWithRelations(
  db: MockDatabase,
  movement: StockMovement
): StockMovementWithRelations {
  const item = db.inventory_items.find(
    (inventoryItem) => inventoryItem.id === movement.inventory_item_id
  );
  const recorder = db.users.find(
    (user) => user.id === movement.recorded_by
  );
  return {
    ...movement,
    item_name: item?.name ?? "Unknown item",
    item_code: item?.code ?? "—",
    recorder_name: recorder?.full_name ?? "Unknown user",
  };
}

function mapMaterialRequest(
  db: MockDatabase,
  request: MockDatabase["material_requests"][number]
): MaterialRequestWithRelations {
  const item = db.inventory_items.find(
    (inventoryItem) => inventoryItem.id === request.inventory_item_id
  );
  const requester = db.users.find((user) => user.id === request.requested_by);
  const order = db.production_orders.find(
    (productionOrder) => productionOrder.id === request.production_order_id
  );
  return {
    ...request,
    item_name: item?.name ?? "Unknown item",
    item_code: item?.code ?? "—",
    requester_name: requester?.full_name ?? "Unknown user",
    order_number: order?.order_number ?? "—",
    batch_code: order?.batch_code ?? "—",
  };
}

function canAccessOrder(user: User, order: ProductionOrder): boolean {
  if (user.role === "admin" || user.role === "plant_manager") return true;
  if (user.role === "dept_head") {
    return order.department_id === user.department_id;
  }
  if (user.role === "supervisor") {
    return (
      order.supervisor_id === user.id ||
      (user.line_id !== null && order.line_id === user.line_id)
    );
  }
  return false;
}

function scopeOrders(db: MockDatabase, user: User): ProductionOrder[] {
  if (user.role === "admin" || user.role === "plant_manager") {
    return [...db.production_orders];
  }
  if (user.role === "dept_head") {
    return db.production_orders.filter(
      (order) => order.department_id === user.department_id
    );
  }
  if (user.role === "supervisor") {
    return db.production_orders.filter(
      (order) =>
        order.supervisor_id === user.id ||
        (user.line_id !== null && order.line_id === user.line_id)
    );
  }
  if (user.role === "worker") {
    const activeOrderIds = new Set(
      db.production_assignments
        .filter(
          (assignment) =>
            assignment.worker_id === user.id &&
            assignment.status === "assigned"
        )
        .map((assignment) => assignment.production_order_id)
    );
    return db.production_orders.filter((order) =>
      activeOrderIds.has(order.id)
    );
  }
  return [];
}

function buildStatusHistory(
  db: MockDatabase,
  order: ProductionOrder
): OrderStatusHistoryEntry[] {
  const relevantLogs = db.audit_logs
    .filter(
      (log) =>
        log.target_id === order.id &&
        (log.action === "order.created" ||
          log.action === "order.completed" ||
          log.action === "order.cancelled")
    )
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const history: OrderStatusHistoryEntry[] = [];
  for (const log of relevantLogs) {
    if (log.action === "order.created") {
      history.push({
        status: "pending",
        at: log.created_at,
        by_name: log.actor_name,
        note: null,
      });
    } else if (log.action === "order.completed") {
      history.push({
        status: "completed",
        at: log.created_at,
        by_name: log.actor_name,
        note: null,
      });
    } else if (log.action === "order.cancelled") {
      const reason =
        typeof log.details.reason === "string" ? log.details.reason : null;
      history.push({
        status: "cancelled",
        at: log.created_at,
        by_name: log.actor_name,
        note: reason,
      });
    }
  }

  if (!history.some((entry) => entry.status === "pending")) {
    const creator = db.users.find((user) => user.id === order.created_by);
    history.unshift({
      status: "pending",
      at: order.created_at,
      by_name: creator?.full_name ?? "System",
      note: null,
    });
  }

  if (
    order.status === "completed" &&
    !history.some((entry) => entry.status === "completed")
  ) {
    const actor = db.users.find((user) => user.id === order.supervisor_id);
    history.push({
      status: "completed",
      at: order.completed_at ?? order.updated_at,
      by_name: actor?.full_name ?? "System",
      note: null,
    });
  }

  if (
    order.status === "cancelled" &&
    !history.some((entry) => entry.status === "cancelled")
  ) {
    history.push({
      status: "cancelled",
      at: order.updated_at,
      by_name: "System",
      note: order.cancel_reason,
    });
  }

  return history.sort((a, b) => a.at.localeCompare(b.at));
}

function batchPrefixFor(department: Department): string {
  const override = BATCH_PREFIX_OVERRIDES[department.code.toUpperCase()];
  if (override) return override;
  return department.code.toUpperCase().slice(0, 3).padEnd(3, "X");
}

function nextBatchCode(db: MockDatabase, department: Department): string {
  const prefix = batchPrefixFor(department);
  const today = todayDateOnly();
  const [year, month] = today.split("-");
  const yymm = `${year.slice(-2)}${month}`;
  const base = `${prefix}-${yymm}-`;
  let highest = 0;
  for (const order of db.production_orders) {
    if (!order.batch_code.startsWith(base)) continue;
    const suffix = Number(order.batch_code.slice(base.length));
    if (Number.isInteger(suffix) && suffix > highest) highest = suffix;
  }
  const next = highest + 1;
  const sequence = next <= 999 ? String(next).padStart(3, "0") : "999";
  return `${base}${sequence}`;
}

function nextOrderNumber(db: MockDatabase): string {
  const year = todayDateOnly().slice(0, 4);
  const prefix = `PO-${year}-`;
  let highest = 0;
  for (const order of db.production_orders) {
    if (!order.order_number.startsWith(prefix)) continue;
    const suffix = Number(order.order_number.slice(prefix.length));
    if (Number.isInteger(suffix) && suffix > highest) highest = suffix;
  }
  return `${prefix}${String(highest + 1).padStart(4, "0")}`;
}

function sortByCreatedAtDesc<T extends { created_at: string; id?: string }>(
  items: T[]
): T[] {
  return items
    .slice()
    .sort((a, b) => {
      const cmp = b.created_at.localeCompare(a.created_at);
      return cmp !== 0 ? cmp : (a.id ?? "").localeCompare(b.id ?? "");
    });
}

function sortBySubmittedAtDesc(items: WorkAndOutputLog[]): WorkAndOutputLog[] {
  return items.slice().sort((a, b) => {
    const cmp = b.submitted_at.localeCompare(a.submitted_at);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });
}

function getOrderForDetail(
  context: FeatureRequestContext,
  orderId: string
): { order: ProductionOrder } | { response: MockHandlerResponse } {
  const order = context.db.production_orders.find(
    (item) => item.id === orderId
  );
  if (!order) {
    return {
      response: fail(404, "NOT_FOUND", "Production order not found."),
    };
  }
  if (!ORDER_VIEW_ROLES.includes(context.user.role)) {
    return {
      response: fail(
        403,
        "FORBIDDEN",
        "You do not have access to this production order."
      ),
    };
  }
  if (!canAccessOrder(context.user, order)) {
    return {
      response: fail(
        403,
        "FORBIDDEN",
        "You do not have access to this production order."
      ),
    };
  }
  return { order };
}

function validateOrderListQuery(
  request: MockHandlerRequest
):
  | {
      filters: {
        status?: OrderStatus;
        departmentId?: string;
        batch?: string;
        search?: string;
        dateFrom?: string;
        dateTo?: string;
        dateField: OrderDateField;
        sort: OrderSortField;
        order: "asc" | "desc";
      };
    }
  | { response: MockHandlerResponse } {
  const fieldErrors: Record<string, string> = {};
  const statusRaw = queryValue(request, "status");
  let status: OrderStatus | undefined;
  if (statusRaw) {
    if ((ORDER_STATUSES as readonly string[]).includes(statusRaw)) {
      status = statusRaw as OrderStatus;
    } else {
      fieldErrors.status = "Choose a valid order status.";
    }
  }

  const dateFieldRaw = queryValue(request, "date_field");
  let dateField: OrderDateField = "created_at";
  if (dateFieldRaw) {
    if ((ORDER_DATE_FIELDS as readonly string[]).includes(dateFieldRaw)) {
      dateField = dateFieldRaw as OrderDateField;
    } else {
      fieldErrors.date_field = "Choose created_at or due_date.";
    }
  }

  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  if (dateFrom && !isValidDateOnly(dateFrom)) {
    fieldErrors.date_from = "Enter a valid start date.";
  }
  if (dateTo && !isValidDateOnly(dateTo)) {
    fieldErrors.date_to = "Enter a valid end date.";
  }
  if (dateFrom && dateTo && isValidDateOnly(dateFrom) && isValidDateOnly(dateTo) && dateFrom > dateTo) {
    fieldErrors.date_to = "End date must be on or after the start date.";
  }

  const sortRaw = queryValue(request, "sort");
  let sort: OrderSortField = "created_at";
  if (sortRaw) {
    if ((ORDER_SORT_FIELDS as readonly string[]).includes(sortRaw)) {
      sort = sortRaw as OrderSortField;
    } else {
      fieldErrors.sort = "Choose a valid sort field.";
    }
  }

  const orderRaw = queryValue(request, "order");
  let order: "asc" | "desc" = sort === "created_at" ? "desc" : "asc";
  if (orderRaw) {
    if (orderRaw === "asc" || orderRaw === "desc") {
      order = orderRaw;
    } else {
      fieldErrors.order = "Choose asc or desc.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { response: validationFail(fieldErrors) };
  }

  return {
    filters: {
      status,
      departmentId: queryValue(request, "department_id"),
      batch: queryValue(request, "batch"),
      search: queryValue(request, "search"),
      dateFrom,
      dateTo,
      dateField,
      sort,
      order,
    },
  };
}

function handleListOrders(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (
    !ORDER_VIEW_ROLES.includes(user.role) &&
    user.role !== "worker"
  ) {
    return fail(
      403,
      "FORBIDDEN",
      "You do not have access to production orders."
    );
  }
  const validation = validateOrderListQuery(request);
  if ("response" in validation) return validation.response;
  const { filters } = validation;
  const { page, pageSize } = parsePagination(request, 20);

  let rows = scopeOrders(db, user).map((order) =>
    toOrderWithRelations(db, order)
  );

  if (filters.status) {
    rows = rows.filter((order) => order.status === filters.status);
  }
  if (filters.departmentId) {
    rows = rows.filter((order) => order.department_id === filters.departmentId);
  }
  if (filters.batch) {
    rows = rows.filter((order) =>
      includesInsensitive(order.batch_code, filters.batch ?? "")
    );
  }
  if (filters.search) {
    const search = filters.search;
    rows = rows.filter(
      (order) =>
        includesInsensitive(order.order_number, search) ||
        includesInsensitive(order.batch_code, search) ||
        includesInsensitive(order.sku.name, search) ||
        includesInsensitive(order.sku.code, search) ||
        includesInsensitive(order.department_name, search) ||
        includesInsensitive(order.line_name, search) ||
        includesInsensitive(order.supervisor_name, search)
    );
  }
  if (filters.dateFrom || filters.dateTo) {
    rows = rows.filter((order) => {
      const comparable =
        filters.dateField === "due_date"
          ? order.due_date
          : order.created_at.slice(0, 10);
      if (filters.dateFrom && comparable < filters.dateFrom) return false;
      if (filters.dateTo && comparable > filters.dateTo) return false;
      return true;
    });
  }

  const direction = filters.order === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    let comparison = 0;
    if (filters.sort === "status") {
      comparison =
        ORDER_STATUS_RANK[a.status] - ORDER_STATUS_RANK[b.status];
    } else if (filters.sort === "due_date") {
      comparison = a.due_date.localeCompare(b.due_date);
    } else if (filters.sort === "batch_code") {
      comparison = a.batch_code.localeCompare(b.batch_code);
    } else {
      comparison = a.created_at.localeCompare(b.created_at);
    }
    if (comparison === 0) comparison = a.id.localeCompare(b.id);
    return comparison * direction;
  });

  return ok(paginate(rows, page, pageSize));
}

function handleBatchPreview(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!ORDER_CREATE_ROLES.includes(user.role)) {
    return fail(
      403,
      "FORBIDDEN",
      "Only admins and department heads can preview batch codes."
    );
  }
  const departmentId = queryValue(request, "department_id");
  if (!departmentId) {
    return validationFail({
      department_id: "Department is required to preview a batch code.",
    });
  }
  const department = db.departments.find((item) => item.id === departmentId);
  if (!department) {
    return validationFail({ department_id: "Choose a valid department." });
  }
  if (user.role === "dept_head" && department.id !== user.department_id) {
    return fail(
      403,
      "FORBIDDEN",
      "You can only create orders for your own department."
    );
  }
  const response: BatchPreviewResponse = {
    batch_code: nextBatchCode(db, department),
  };
  return ok(response);
}

function handleCreateOrder(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!ORDER_CREATE_ROLES.includes(user.role)) {
    return fail(
      403,
      "FORBIDDEN",
      "Only admins and department heads can create production orders."
    );
  }
  const parsed = createOrderPayloadSchema.safeParse(request.body);
  if (!parsed.success) {
    return validationFail(zonedFieldErrors(parsed.error.issues));
  }
  const payload: CreateOrderRequest = parsed.data;

  if (user.role === "dept_head" && payload.department_id !== user.department_id) {
    return fail(
      403,
      "FORBIDDEN",
      "You can only create orders for your own department."
    );
  }

  const fieldErrors: Record<string, string> = {};
  const department = db.departments.find(
    (item) => item.id === payload.department_id
  );
  if (!department) {
    fieldErrors.department_id = "Choose a valid department.";
  }
  const sku = db.products_skus.find((item) => item.id === payload.sku_id);
  if (!sku || !sku.is_active) {
    fieldErrors.sku_id = "Choose an active SKU from this department.";
  } else if (!department || sku.department_id !== department.id) {
    fieldErrors.sku_id = "Choose a SKU from the selected department.";
  }
  const line = db.production_lines.find(
    (item) => item.id === payload.line_id
  );
  if (!line || !line.is_active) {
    fieldErrors.line_id = "Choose an active production line.";
  } else if (!department || line.department_id !== department.id) {
    fieldErrors.line_id = "Choose a production line from the selected department.";
  }
  const supervisor = db.users.find(
    (item) => item.id === payload.supervisor_id
  );
  if (
    !supervisor ||
    supervisor.role !== "supervisor" ||
    !supervisor.is_active
  ) {
    fieldErrors.supervisor_id = "Choose an active supervisor.";
  } else if (!department || supervisor.department_id !== department.id) {
    fieldErrors.supervisor_id =
      "Choose a supervisor from the selected department.";
  }
  if (payload.due_date < todayDateOnly()) {
    fieldErrors.due_date = "Due date cannot be in the past.";
  }

  if (Object.keys(fieldErrors).length > 0 || !department) {
    return validationFail(fieldErrors);
  }

  const timestamp = new Date().toISOString();
  const order: ProductionOrder = {
    id: crypto.randomUUID(),
    order_number: nextOrderNumber(db),
    sku_id: payload.sku_id,
    department_id: payload.department_id,
    line_id: payload.line_id,
    supervisor_id: payload.supervisor_id,
    batch_code: nextBatchCode(db, department),
    target_quantity: payload.target_quantity,
    due_date: payload.due_date,
    status: "pending",
    cancel_reason: null,
    created_by: user.id,
    created_at: timestamp,
    updated_at: timestamp,
    completed_at: null,
  };
  db.production_orders.push(order);

  const audit: AuditLog = {
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "order.created",
    table_name: "production_orders",
    target_id: order.id,
    details: {
      order_number: order.order_number,
      batch_code: order.batch_code,
      target_quantity: order.target_quantity,
    },
    created_at: timestamp,
  };
  db.audit_logs.push(audit);
  saveMockDatabase(db);

  return ok(toOrderWithRelations(db, order), 201);
}

function handleOrderDetail(
  context: FeatureRequestContext,
  orderId: string
): MockHandlerResponse {
  const result = getOrderForDetail(context, orderId);
  if ("response" in result) return result.response;
  const detail: ProductionOrderDetail = {
    ...toOrderWithRelations(context.db, result.order),
    status_history: buildStatusHistory(context.db, result.order),
  };
  return ok(detail);
}

function handleUpdateOrderStatus(
  context: FeatureRequestContext,
  orderId: string
): MockHandlerResponse {
  const { request, db, user } = context;
  if (!ORDER_STATUS_ROLES.includes(user.role)) {
    return fail(
      403,
      "FORBIDDEN",
      "Only admins and department heads can update order status."
    );
  }
  const order = db.production_orders.find((item) => item.id === orderId);
  if (!order) {
    return fail(404, "NOT_FOUND", "Production order not found.");
  }
  if (user.role === "dept_head" && order.department_id !== user.department_id) {
    return fail(
      403,
      "FORBIDDEN",
      "You can only update orders for your own department."
    );
  }
  if (order.status === "completed" || order.status === "cancelled") {
    return fail(
      409,
      "CONFLICT",
      `This order is already ${order.status} and cannot be changed.`
    );
  }

  const parsed = orderStatusPayloadSchema.safeParse(request.body);
  if (!parsed.success) {
    return validationFail(zonedFieldErrors(parsed.error.issues));
  }
  const payload: UpdateOrderStatusRequest["action"] = parsed.data.action;

  const timestamp = new Date().toISOString();
  const previousStatus = order.status;
  let auditAction: string;

  if (payload === "complete") {
    const orderLogs = db.work_and_output_logs.filter(
      (log) => log.production_order_id === order.id
    );
    const pendingLogs = orderLogs.filter((log) => log.status === "submitted");
    if (pendingLogs.length > 0) {
      return fail(
        409,
        "CONFLICT",
        "Resolve pending work log reviews before completing this order."
      );
    }
    const hasApprovedOutput = orderLogs.some(
      (log) => log.status === "approved" && log.units_completed > 0
    );
    const hasPassedQc = db.qc_inspections.some(
      (inspection) =>
        inspection.production_order_id === order.id &&
        inspection.result === "passed" &&
        inspection.passed_units > 0
    );
    if (!hasApprovedOutput && !hasPassedQc) {
      return fail(
        409,
        "CONFLICT",
        "At least one approved or QC-passed output is required before completing this order."
      );
    }
    order.status = "completed";
    order.completed_at = timestamp;
    order.cancel_reason = null;
    order.updated_at = timestamp;
    auditAction = "order.completed";
  } else {
    order.status = "cancelled";
    order.cancel_reason = parsed.data.reason ?? null;
    order.completed_at = null;
    order.updated_at = timestamp;
    auditAction = "order.cancelled";
  }

  const details: Record<string, string | number | boolean | null> = {
    order_number: order.order_number,
    batch_code: order.batch_code,
    from_status: previousStatus,
    to_status: order.status,
  };
  if (parsed.data.action === "cancel" && parsed.data.reason) {
    details.reason = parsed.data.reason;
  }

  const audit: AuditLog = {
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: auditAction,
    table_name: "production_orders",
    target_id: order.id,
    details,
    created_at: timestamp,
  };
  db.audit_logs.push(audit);
  saveMockDatabase(db);

  return ok(toOrderWithRelations(db, order));
}

function handleNestedList(
  context: FeatureRequestContext,
  orderId: string,
  resource: "work-logs" | "material-requests" | "qc-inspections" | "stock-movements"
): MockHandlerResponse {
  const { request, db } = context;
  const result = getOrderForDetail(context, orderId);
  if ("response" in result) return result.response;
  const order = result.order;
  const { page, pageSize } = parsePagination(request, 20);

  if (resource === "work-logs") {
    const statusRaw = queryValue(request, "status");
    if (
      statusRaw &&
      !(WORK_LOG_STATUSES as readonly string[]).includes(statusRaw)
    ) {
      return validationFail({ status: "Choose a valid work log status." });
    }
    let logs = db.work_and_output_logs.filter(
      (log) => log.production_order_id === order.id
    );
    if (statusRaw) {
      logs = logs.filter((log) => log.status === statusRaw);
    }
    const items = sortBySubmittedAtDesc(logs).map((log) =>
      toWorkLogWithRelations(db, log)
    );
    return ok(paginate(items, page, pageSize));
  }

  if (resource === "material-requests") {
    const statusRaw = queryValue(request, "status");
    if (
      statusRaw &&
      !(MATERIAL_REQUEST_STATUSES as readonly string[]).includes(statusRaw)
    ) {
      return validationFail({
        status: "Choose a valid material request status.",
      });
    }
    let requests = db.material_requests.filter(
      (item) => item.production_order_id === order.id
    );
    if (statusRaw) {
      requests = requests.filter((item) => item.status === statusRaw);
    }
    const items = sortByCreatedAtDesc(requests).map((item) =>
      mapMaterialRequest(db, item)
    );
    return ok(paginate(items, page, pageSize));
  }

  if (resource === "qc-inspections") {
    const resultRaw = queryValue(request, "result");
    if (
      resultRaw &&
      !(QC_RESULTS as readonly string[]).includes(resultRaw)
    ) {
      return validationFail({ result: "Choose a valid QC result." });
    }
    let inspections = db.qc_inspections.filter(
      (item) => item.production_order_id === order.id
    );
    if (resultRaw) {
      inspections = inspections.filter((item) => item.result === resultRaw);
    }
    const items = inspections
      .slice()
      .sort((a, b) => b.inspected_at.localeCompare(a.inspected_at))
      .map((item) => toQcInspectionWithRelations(db, item));
    return ok(paginate(items, page, pageSize));
  }

  const materialRequestIds = new Set(
    db.material_requests
      .filter((item) => item.production_order_id === order.id)
      .map((item) => item.id)
  );
  const movements = db.stock_movements.filter((movement) => {
    if (movement.reference_type === "adjustment") return false;
    if (movement.batch_code === order.batch_code) return true;
    return (
      movement.reference_type === "material_request" &&
      movement.reference_id !== null &&
      materialRequestIds.has(movement.reference_id)
    );
  });
  const items = sortByCreatedAtDesc(movements).map((movement) =>
    toStockMovementWithRelations(db, movement)
  );
  return ok(paginate(items, page, pageSize));
}

function handleUsersList(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!USER_LIST_ROLES.includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to users.");
  }
  const { page, pageSize } = parsePagination(request, 20);
  const search = queryValue(request, "search");
  const role = queryValue(request, "role");
  const departmentId = queryValue(request, "department_id");
  const lineId = queryValue(request, "line_id");
  const status = queryValue(request, "status");
  const sort = queryValue(request, "sort") ?? "full_name";
  const order = queryValue(request, "order") === "desc" ? "desc" : "asc";

  let users = [...db.users];
  if (user.role === "dept_head") {
    users = users.filter((item) => item.department_id === user.department_id);
  } else if (user.role === "supervisor") {
    users = users.filter(
      (item) =>
        item.role === "worker" &&
        user.line_id !== null &&
        item.line_id === user.line_id
    );
  } else if (user.role === "plant_manager") {
    users = users.filter((item) => item.is_active);
  }

  if (search) {
    users = users.filter(
      (item) =>
        includesInsensitive(item.full_name, search) ||
        includesInsensitive(item.email, search)
    );
  }
  if (role) {
    users = users.filter((item) => item.role === role);
  }
  if (departmentId) {
    users = users.filter((item) => item.department_id === departmentId);
  }
  if (lineId) {
    users = users.filter((item) => item.line_id === lineId);
  }
  if (status === "active") {
    users = users.filter((item) => item.is_active);
  } else if (status === "inactive") {
    users = users.filter((item) => !item.is_active);
  }

  const sortOptions = ["full_name", "email", "role", "created_at"];
  const sortKey = sortOptions.includes(sort) ? sort : "full_name";
  const direction = order === "asc" ? 1 : -1;
  users.sort((a, b) => {
    const comparison = String(a[sortKey as keyof User]).localeCompare(
      String(b[sortKey as keyof User])
    );
    return comparison !== 0
      ? comparison * direction
      : a.id.localeCompare(b.id);
  });

  const items = users.map((item) => toUserWithRelations(db, item));
  return ok(paginate(items, page, pageSize));
}

function handleDepartments(context: FeatureRequestContext): MockHandlerResponse {
  const items = context.db.departments
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((department) => toDepartmentWithRelations(context.db, department));
  return ok({ items });
}

function handleProductionLines(
  context: FeatureRequestContext
): MockHandlerResponse {
  const { request, db } = context;
  const departmentId = queryValue(request, "department_id");
  const includeInactive = queryValue(request, "include_inactive") === "true";
  let lines = [...db.production_lines];
  if (!includeInactive) {
    lines = lines.filter((line) => line.is_active);
  }
  if (departmentId) {
    lines = lines.filter((line) => line.department_id === departmentId);
  }
  const items = lines
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((line) => toLineWithRelations(db, line));
  return ok({ items });
}

function handleSkus(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db } = context;
  const { page, pageSize } = parsePagination(request, 20);
  const search = queryValue(request, "search");
  const departmentId = queryValue(request, "department_id");
  const includeInactive = queryValue(request, "include_inactive") === "true";

  let skus = [...db.products_skus];
  if (!includeInactive) {
    skus = skus.filter((sku) => sku.is_active);
  }
  if (departmentId) {
    skus = skus.filter((sku) => sku.department_id === departmentId);
  }
  if (search) {
    skus = skus.filter(
      (sku) =>
        includesInsensitive(sku.name, search) ||
        includesInsensitive(sku.code, search)
    );
  }
  skus.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const items = skus.map((sku) => toSkuWithRelations(db, sku));
  return ok(paginate(items, page, pageSize));
}

function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function handleFeatureRequest(
  context: FeatureRequestContext
): MockHandlerResponse {
  const { request } = context;
  const method = request.method.toUpperCase();
  const path = request.path;

  if (method === "GET" && path === "/departments") {
    return handleDepartments(context);
  }
  if (method === "GET" && path === "/production-lines") {
    return handleProductionLines(context);
  }
  if (method === "GET" && path === "/skus") {
    return handleSkus(context);
  }
  if (method === "GET" && path === "/users") {
    return handleUsersList(context);
  }

  if (method === "GET" && path === "/production-orders") {
    return handleListOrders(context);
  }
  if (method === "GET" && path === "/production-orders/batch-preview") {
    return handleBatchPreview(context);
  }
  if (method === "POST" && path === "/production-orders") {
    return handleCreateOrder(context);
  }

  const statusMatch = path.match(/^\/production-orders\/([^/]+)\/status$/);
  if (method === "POST" && statusMatch) {
    return handleUpdateOrderStatus(
      context,
      decodePathSegment(statusMatch[1])
    );
  }

  const nestedMatch = path.match(
    /^\/production-orders\/([^/]+)\/(work-logs|material-requests|qc-inspections|stock-movements)$/
  );
  if (method === "GET" && nestedMatch) {
    return handleNestedList(
      context,
      decodePathSegment(nestedMatch[1]),
      nestedMatch[2] as
        | "work-logs"
        | "material-requests"
        | "qc-inspections"
        | "stock-movements"
    );
  }

  const detailMatch = path.match(/^\/production-orders\/([^/]+)$/);
  if (method === "GET" && detailMatch) {
    return handleOrderDetail(context, decodePathSegment(detailMatch[1]));
  }

  return fail(404, "NOT_FOUND", "This mock endpoint does not exist.");
}
