import type { MockDatabase, MockHandlerRequest, MockHandlerResponse } from "@/mocks/types";
import { attendanceStatusFor, isAttendedStatus } from "@/mocks/attendance";
import {
  handleAnalyticsDefectTrend,
  handleAnalyticsFactoryOverview,
  handleAnalyticsTargetVsActual,
  handleReportsFactory,
  isAnalyticsRoute,
} from "@/mocks/analytics";
import { saveMockDatabase } from "@/mocks/store";
import { addDaysDateOnly, isValidDateOnly, todayDateOnly } from "@/lib/dates";
import {
  clockOutPayloadSchema,
  createAssignmentPayloadSchema,
  createDispatchLogPayloadSchema,
  createLineIssuePayloadSchema,
  createMaterialRequestPayloadSchema,
  createOrderPayloadSchema,
  createQcInspectionPayloadSchema,
  createWorkLogPayloadSchema,
  manualAttendancePayloadSchema,
  materialRequestIssueSchema,
  materialRequestRejectSchema,
  orderStatusPayloadSchema,
  receiveFinishedGoodsPayloadSchema,
  receiveSupplyPayloadSchema,
  resolveLineIssuePayloadSchema,
  reviewWorkLogRejectSchema,
} from "@/lib/validation";
import type {
  BatchPreviewResponse,
  CreateAssignmentRequest,
  CreateLineIssueRequest,
  CreateMaterialRequestRequest,
  CreateOrderRequest,
  AttendanceListResponse,
  CreateWorkLogRequest,
  CreateDispatchLogRequest,
  CreateQcInspectionRequest,
  InventorySummaryResponse,
  LineSummaryResponse,
  LineTeamResponse,
  ManualAttendanceRequest,
  Paginated,
  QcDefectTrendResponse,
  QcQueueDetailResponse,
  QcQueueItem,
  QcQueueResponse,
  QcSummaryResponse,
  QcTopDefectsResponse,
  ReceiveFinishedGoodsRequest,
  ReceiveFinishedGoodsResponse,
  ReceiveSupplyRequest,
  ReceiveSupplyResponse,
  ReceivingQueueItem,
  ReceivingQueueResponse,
  UpdateOrderStatusRequest,
  WorkerShiftResponse,
} from "@/types/api";
import type { DepartmentOverviewResponse, DepartmentPeopleResponse } from "@/services/department";
import type {
  AttendanceRecord,
  AuditLog,
  Department,
  DepartmentWithRelations,
  DispatchLog,
  DispatchLogWithRelations,
  InventoryItem,
  InventoryItemWithRelations,
  LineIssueWithRelations,
  MaterialRequestStatus,
  MaterialRequestWithRelations,
  OrderStatus,
  OrderStatusHistoryEntry,
  ProductSku,
  ProductSkuWithRelations,
  ProductionAssignment,
  ProductionAssignmentWithRelations,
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
  Shift,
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

const ORDER_VIEW_ROLES: readonly RoleKey[] = ["admin", "dept_head", "supervisor", "plant_manager"];
const ORDER_CREATE_ROLES: readonly RoleKey[] = ["admin", "dept_head"];
const ORDER_STATUS_ROLES: readonly RoleKey[] = ["admin", "dept_head"];
const USER_LIST_ROLES: readonly RoleKey[] = ["admin", "dept_head", "supervisor", "plant_manager"];
const ORDER_STATUSES: readonly OrderStatus[] = ["pending", "in_progress", "completed", "cancelled"];
const WORK_LOG_STATUSES: readonly WorkLogStatus[] = ["submitted", "approved", "rejected"];
const MATERIAL_REQUEST_STATUSES: readonly MaterialRequestStatus[] = [
  "requested",
  "approved",
  "issued",
  "rejected",
];
const QC_RESULTS: readonly QcResult[] = ["passed", "hold_for_rework", "rejected"];
const ORDER_SORT_FIELDS = ["created_at", "due_date", "batch_code", "status"] as const;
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

export function ok<T>(body: T, status = 200): MockHandlerResponse {
  return { status, body };
}

export function fail(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>,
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

export function validationFail(
  fieldErrors: Record<string, string>,
  message = "Check the highlighted fields.",
): MockHandlerResponse {
  return fail(422, "VALIDATION_ERROR", message, fieldErrors);
}

export function zonedFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export function queryValue(request: MockHandlerRequest, key: string): string | undefined {
  const raw = request.query?.[key];
  if (raw === undefined || raw === null) return undefined;
  const value = String(raw).trim();
  return value.length > 0 ? value : undefined;
}

export function parsePagination(
  request: MockHandlerRequest,
  defaultPageSize = 20,
): { page: number; pageSize: number } {
  const rawPage = queryValue(request, "page");
  const rawPageSize = queryValue(request, "page_size");
  const parsedPage = rawPage ? Number(rawPage) : 1;
  const parsedPageSize = rawPageSize ? Number(rawPageSize) : defaultPageSize;
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  let pageSize =
    Number.isInteger(parsedPageSize) && parsedPageSize >= 1 ? parsedPageSize : defaultPageSize;
  if (pageSize > 100) pageSize = 100;
  return { page, pageSize };
}

export function paginate<T>(items: T[], page: number, pageSize: number): Paginated<T> {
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

export function includesInsensitive(value: string | null | undefined, query: string): boolean {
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

export function toUserWithRelations(db: MockDatabase, user: User): UserWithRelations {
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

export function toDepartmentWithRelations(
  db: MockDatabase,
  department: Department,
): DepartmentWithRelations {
  const head = department.head_user_id
    ? db.users.find((item) => item.id === department.head_user_id)
    : undefined;
  return {
    ...department,
    head_user: toPublicUserSummary(head),
    line_count: db.production_lines.filter((line) => line.department_id === department.id).length,
    active_order_count: db.production_orders.filter(
      (order) =>
        order.department_id === department.id &&
        (order.status === "pending" || order.status === "in_progress"),
    ).length,
  };
}

export function toLineWithRelations(
  db: MockDatabase,
  line: ProductionLine,
): ProductionLineWithRelations {
  const department = db.departments.find((item) => item.id === line.department_id);
  const supervisor = line.supervisor_id
    ? db.users.find((item) => item.id === line.supervisor_id)
    : undefined;
  return {
    ...line,
    department_name: department?.name ?? "Unassigned",
    supervisor_name: supervisor?.full_name ?? null,
    worker_count: db.users.filter(
      (user) => user.line_id === line.id && user.role === "worker" && user.is_active,
    ).length,
  };
}

export function toSkuWithRelations(db: MockDatabase, sku: ProductSku): ProductSkuWithRelations {
  const department = db.departments.find((item) => item.id === sku.department_id);
  return {
    ...sku,
    department_name: department?.name ?? "Unassigned",
  };
}

function getLatestInspectionForLog(db: MockDatabase, workLogId: string): QcInspection | undefined {
  return db.qc_inspections
    .filter((inspection) => inspection.work_log_id === workLogId)
    .sort((a, b) => b.inspected_at.localeCompare(a.inspected_at))[0];
}

export function getLatestInspections(db: MockDatabase): QcInspection[] {
  const latestByLog = new Map<string, QcInspection>();
  for (const inspection of db.qc_inspections) {
    const current = latestByLog.get(inspection.work_log_id);
    if (!current || inspection.inspected_at > current.inspected_at) {
      latestByLog.set(inspection.work_log_id, inspection);
    }
  }
  return Array.from(latestByLog.values());
}

export function computeCompletedQuantity(db: MockDatabase, orderId: string): number {
  const logs = db.work_and_output_logs.filter((log) => log.production_order_id === orderId);
  const inspectedLogIds = new Set<string>();
  let completed = 0;

  for (const log of logs) {
    if (log.status !== "approved") continue;
    inspectedLogIds.add(log.id);
    const latestInspection = getLatestInspectionForLog(db, log.id);
    if (latestInspection) {
      if (latestInspection.result === "passed") completed += latestInspection.passed_units;
    } else {
      completed += log.units_completed;
    }
  }

  for (const inspection of getLatestInspections(db)) {
    if (inspection.production_order_id !== orderId) continue;
    if (inspection.result === "passed" && !inspectedLogIds.has(inspection.work_log_id)) {
      completed += inspection.passed_units;
    }
  }

  return completed;
}

function toOrderWithRelations(
  db: MockDatabase,
  order: ProductionOrder,
): ProductionOrderWithRelations {
  const sku = db.products_skus.find((item) => item.id === order.sku_id);
  const department = db.departments.find((item) => item.id === order.department_id);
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

function toWorkLogWithRelations(db: MockDatabase, log: WorkAndOutputLog): WorkLogWithRelations {
  const worker = db.users.find((item) => item.id === log.worker_id);
  const reviewer = log.reviewed_by
    ? db.users.find((item) => item.id === log.reviewed_by)
    : undefined;
  const sku = db.products_skus.find((item) => item.id === log.sku_id);
  const order = db.production_orders.find((item) => item.id === log.production_order_id);
  return {
    ...log,
    worker_name: worker?.full_name ?? "Unknown worker",
    reviewer_name: reviewer?.full_name ?? null,
    sku_name: sku?.name ?? "Unknown SKU",
    order_number: order?.order_number ?? "—",
  };
}

function toAssignmentWithRelations(
  db: MockDatabase,
  assignment: ProductionAssignment,
): ProductionAssignmentWithRelations {
  const worker = db.users.find((item) => item.id === assignment.worker_id);
  const order = db.production_orders.find((item) => item.id === assignment.production_order_id);
  const sku = order ? db.products_skus.find((item) => item.id === order.sku_id) : undefined;
  return {
    ...assignment,
    worker_name: worker?.full_name ?? "Unknown worker",
    order_number: order?.order_number ?? "—",
    sku_name: sku?.name ?? "Unknown SKU",
    batch_code: order?.batch_code ?? "—",
    sku_unit: sku?.unit ?? "pcs",
  };
}

function toLineIssueWithRelations(
  db: MockDatabase,
  issue: MockDatabase["line_issues"][number],
): LineIssueWithRelations {
  const line = db.production_lines.find((item) => item.id === issue.line_id);
  const reporter = db.users.find((item) => item.id === issue.reported_by);
  const resolver = issue.resolved_by
    ? db.users.find((item) => item.id === issue.resolved_by)
    : undefined;
  return {
    ...issue,
    line_name: line?.name ?? "Unassigned line",
    reporter_name: reporter?.full_name ?? "Unknown user",
    resolver_name: resolver?.full_name ?? null,
  };
}

function toQcInspectionWithRelations(
  db: MockDatabase,
  inspection: QcInspection,
): QcInspectionWithRelations {
  const inspector = db.users.find((item) => item.id === inspection.inspector_id);
  const sku = db.products_skus.find((item) => item.id === inspection.sku_id);
  const latest = getLatestInspectionForLog(db, inspection.work_log_id);
  return {
    ...inspection,
    inspector_name: inspector?.full_name ?? "Unknown inspector",
    sku_name: sku?.name ?? "Unknown SKU",
    is_latest: latest?.id === inspection.id,
  };
}

function toStockMovementWithRelations(
  db: MockDatabase,
  movement: StockMovement,
): StockMovementWithRelations {
  const item = db.inventory_items.find(
    (inventoryItem) => inventoryItem.id === movement.inventory_item_id,
  );
  const recorder = db.users.find((user) => user.id === movement.recorded_by);
  return {
    ...movement,
    item_name: item?.name ?? "Unknown item",
    item_code: item?.code ?? "—",
    recorder_name: recorder?.full_name ?? "Unknown user",
  };
}

function mapMaterialRequest(
  db: MockDatabase,
  request: MockDatabase["material_requests"][number],
): MaterialRequestWithRelations {
  const item = db.inventory_items.find(
    (inventoryItem) => inventoryItem.id === request.inventory_item_id,
  );
  const requester = db.users.find((user) => user.id === request.requested_by);
  const order = db.production_orders.find(
    (productionOrder) => productionOrder.id === request.production_order_id,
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
      order.supervisor_id === user.id || (user.line_id !== null && order.line_id === user.line_id)
    );
  }
  return false;
}

function scopeOrders(db: MockDatabase, user: User): ProductionOrder[] {
  if (user.role === "admin" || user.role === "plant_manager") {
    return [...db.production_orders];
  }
  if (user.role === "dept_head") {
    return db.production_orders.filter((order) => order.department_id === user.department_id);
  }
  if (user.role === "supervisor") {
    return db.production_orders.filter(
      (order) =>
        order.supervisor_id === user.id ||
        (user.line_id !== null && order.line_id === user.line_id),
    );
  }
  if (user.role === "worker") {
    const activeOrderIds = new Set(
      db.production_assignments
        .filter(
          (assignment) => assignment.worker_id === user.id && assignment.status === "assigned",
        )
        .map((assignment) => assignment.production_order_id),
    );
    return db.production_orders.filter((order) => activeOrderIds.has(order.id));
  }
  return [];
}

function buildStatusHistory(db: MockDatabase, order: ProductionOrder): OrderStatusHistoryEntry[] {
  const relevantLogs = db.audit_logs
    .filter(
      (log) =>
        log.target_id === order.id &&
        (log.action === "order.created" ||
          log.action === "order.started" ||
          log.action === "order.completed" ||
          log.action === "order.cancelled"),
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
    } else if (log.action === "order.started") {
      history.push({
        status: "in_progress",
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
      const reason = typeof log.details.reason === "string" ? log.details.reason : null;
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

  const firstAssignment = db.production_assignments
    .filter((assignment) => assignment.production_order_id === order.id)
    .sort((a, b) => a.assigned_at.localeCompare(b.assigned_at))[0];

  if (firstAssignment && !history.some((entry) => entry.status === "in_progress")) {
    const actor = db.users.find((user) => user.id === firstAssignment.assigned_by);
    history.push({
      status: "in_progress",
      at: firstAssignment.assigned_at,
      by_name: actor?.full_name ?? "System",
      note: null,
    });
  }

  if (order.status === "completed" && !history.some((entry) => entry.status === "completed")) {
    const actor = db.users.find((user) => user.id === order.supervisor_id);
    history.push({
      status: "completed",
      at: order.completed_at ?? order.updated_at,
      by_name: actor?.full_name ?? "System",
      note: null,
    });
  }

  if (order.status === "cancelled" && !history.some((entry) => entry.status === "cancelled")) {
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

function sortByCreatedAtDesc<T extends { created_at: string; id?: string }>(items: T[]): T[] {
  return items.slice().sort((a, b) => {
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
  orderId: string,
): { order: ProductionOrder } | { response: MockHandlerResponse } {
  const order = context.db.production_orders.find((item) => item.id === orderId);
  if (!order) {
    return {
      response: fail(404, "NOT_FOUND", "Production order not found."),
    };
  }
  if (!ORDER_VIEW_ROLES.includes(context.user.role)) {
    return {
      response: fail(403, "FORBIDDEN", "You do not have access to this production order."),
    };
  }
  if (!canAccessOrder(context.user, order)) {
    return {
      response: fail(403, "FORBIDDEN", "You do not have access to this production order."),
    };
  }
  return { order };
}

function validateOrderListQuery(request: MockHandlerRequest):
  | {
      filters: {
        status?: OrderStatus;
        departmentId?: string;
        lineId?: string;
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
  if (
    dateFrom &&
    dateTo &&
    isValidDateOnly(dateFrom) &&
    isValidDateOnly(dateTo) &&
    dateFrom > dateTo
  ) {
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
      lineId: queryValue(request, "line_id"),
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
  if (!ORDER_VIEW_ROLES.includes(user.role) && user.role !== "worker") {
    return fail(403, "FORBIDDEN", "You do not have access to production orders.");
  }
  const validation = validateOrderListQuery(request);
  if ("response" in validation) return validation.response;
  const { filters } = validation;
  const { page, pageSize } = parsePagination(request, 20);

  let rows = scopeOrders(db, user).map((order) => toOrderWithRelations(db, order));

  if (filters.status) {
    rows = rows.filter((order) => order.status === filters.status);
  }
  if (filters.departmentId) {
    rows = rows.filter((order) => order.department_id === filters.departmentId);
  }
  if (filters.lineId) {
    rows = rows.filter((order) => order.line_id === filters.lineId);
  }
  if (filters.batch) {
    rows = rows.filter((order) => includesInsensitive(order.batch_code, filters.batch ?? ""));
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
        includesInsensitive(order.supervisor_name, search),
    );
  }
  if (filters.dateFrom || filters.dateTo) {
    rows = rows.filter((order) => {
      const comparable =
        filters.dateField === "due_date" ? order.due_date : order.created_at.slice(0, 10);
      if (filters.dateFrom && comparable < filters.dateFrom) return false;
      if (filters.dateTo && comparable > filters.dateTo) return false;
      return true;
    });
  }

  const direction = filters.order === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    let comparison = 0;
    if (filters.sort === "status") {
      comparison = ORDER_STATUS_RANK[a.status] - ORDER_STATUS_RANK[b.status];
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
    return fail(403, "FORBIDDEN", "Only admins and department heads can preview batch codes.");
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
    return fail(403, "FORBIDDEN", "You can only create orders for your own department.");
  }
  const response: BatchPreviewResponse = {
    batch_code: nextBatchCode(db, department),
  };
  return ok(response);
}

function handleCreateOrder(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!ORDER_CREATE_ROLES.includes(user.role)) {
    return fail(403, "FORBIDDEN", "Only admins and department heads can create production orders.");
  }
  const parsed = createOrderPayloadSchema.safeParse(request.body);
  if (!parsed.success) {
    return validationFail(zonedFieldErrors(parsed.error.issues));
  }
  const payload: CreateOrderRequest = parsed.data;

  if (user.role === "dept_head" && payload.department_id !== user.department_id) {
    return fail(403, "FORBIDDEN", "You can only create orders for your own department.");
  }

  const fieldErrors: Record<string, string> = {};
  const department = db.departments.find((item) => item.id === payload.department_id);
  if (!department) {
    fieldErrors.department_id = "Choose a valid department.";
  }
  const sku = db.products_skus.find((item) => item.id === payload.sku_id);
  if (!sku || !sku.is_active) {
    fieldErrors.sku_id = "Choose an active SKU from this department.";
  } else if (!department || sku.department_id !== department.id) {
    fieldErrors.sku_id = "Choose a SKU from the selected department.";
  }
  const line = db.production_lines.find((item) => item.id === payload.line_id);
  if (!line || !line.is_active) {
    fieldErrors.line_id = "Choose an active production line.";
  } else if (!department || line.department_id !== department.id) {
    fieldErrors.line_id = "Choose a production line from the selected department.";
  }
  const supervisor = db.users.find((item) => item.id === payload.supervisor_id);
  if (!supervisor || supervisor.role !== "supervisor" || !supervisor.is_active) {
    fieldErrors.supervisor_id = "Choose an active supervisor.";
  } else if (!department || supervisor.department_id !== department.id) {
    fieldErrors.supervisor_id = "Choose a supervisor from the selected department.";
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

function handleOrderDetail(context: FeatureRequestContext, orderId: string): MockHandlerResponse {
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
  orderId: string,
): MockHandlerResponse {
  const { request, db, user } = context;
  if (!ORDER_STATUS_ROLES.includes(user.role)) {
    return fail(403, "FORBIDDEN", "Only admins and department heads can update order status.");
  }
  const order = db.production_orders.find((item) => item.id === orderId);
  if (!order) {
    return fail(404, "NOT_FOUND", "Production order not found.");
  }
  if (user.role === "dept_head" && order.department_id !== user.department_id) {
    return fail(403, "FORBIDDEN", "You can only update orders for your own department.");
  }
  if (order.status === "completed" || order.status === "cancelled") {
    return fail(409, "CONFLICT", `This order is already ${order.status} and cannot be changed.`);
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
    const orderLogs = db.work_and_output_logs.filter((log) => log.production_order_id === order.id);
    const pendingLogs = orderLogs.filter((log) => log.status === "submitted");
    if (pendingLogs.length > 0) {
      return fail(
        409,
        "CONFLICT",
        "Resolve pending work log reviews before completing this order.",
      );
    }
    const hasApprovedOutput = orderLogs.some(
      (log) => log.status === "approved" && log.units_completed > 0,
    );
    const hasPassedQc = getLatestInspections(db).some(
      (inspection) =>
        inspection.production_order_id === order.id &&
        inspection.result === "passed" &&
        inspection.passed_units > 0,
    );
    if (!hasApprovedOutput && !hasPassedQc) {
      return fail(
        409,
        "CONFLICT",
        "At least one approved or QC-passed output is required before completing this order.",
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
  resource: "work-logs" | "material-requests" | "qc-inspections" | "stock-movements",
): MockHandlerResponse {
  const { request, db } = context;
  const result = getOrderForDetail(context, orderId);
  if ("response" in result) return result.response;
  const order = result.order;
  const { page, pageSize } = parsePagination(request, 20);

  if (resource === "work-logs") {
    const statusRaw = queryValue(request, "status");
    if (statusRaw && !(WORK_LOG_STATUSES as readonly string[]).includes(statusRaw)) {
      return validationFail({ status: "Choose a valid work log status." });
    }
    let logs = db.work_and_output_logs.filter((log) => log.production_order_id === order.id);
    if (statusRaw) {
      logs = logs.filter((log) => log.status === statusRaw);
    }
    const items = sortBySubmittedAtDesc(logs).map((log) => toWorkLogWithRelations(db, log));
    return ok(paginate(items, page, pageSize));
  }

  if (resource === "material-requests") {
    const statusRaw = queryValue(request, "status");
    if (statusRaw && !(MATERIAL_REQUEST_STATUSES as readonly string[]).includes(statusRaw)) {
      return validationFail({
        status: "Choose a valid material request status.",
      });
    }
    let requests = db.material_requests.filter((item) => item.production_order_id === order.id);
    if (statusRaw) {
      requests = requests.filter((item) => item.status === statusRaw);
    }
    const items = sortByCreatedAtDesc(requests).map((item) => mapMaterialRequest(db, item));
    return ok(paginate(items, page, pageSize));
  }

  if (resource === "qc-inspections") {
    const resultRaw = queryValue(request, "result");
    if (resultRaw && !(QC_RESULTS as readonly string[]).includes(resultRaw)) {
      return validationFail({ result: "Choose a valid QC result." });
    }
    let inspections = db.qc_inspections.filter((item) => item.production_order_id === order.id);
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
      .map((item) => item.id),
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
    toStockMovementWithRelations(db, movement),
  );
  return ok(paginate(items, page, pageSize));
}

function supervisorLine(context: FeatureRequestContext): ProductionLine | null {
  if (context.user.role !== "supervisor" || !context.user.line_id) return null;
  return context.db.production_lines.find((line) => line.id === context.user.line_id) ?? null;
}

function scopedLine(
  context: FeatureRequestContext,
  requestedLineId?: string,
): ProductionLine | null {
  const line = requestedLineId
    ? context.db.production_lines.find((item) => item.id === requestedLineId)
    : supervisorLine(context);
  if (!line) return null;
  if (context.user.role === "supervisor") {
    return line.id === context.user.line_id ? line : null;
  }
  if (context.user.role === "dept_head") {
    return line.department_id === context.user.department_id ? line : null;
  }
  if (context.user.role === "plant_manager") return requestedLineId ? line : null;
  if (context.user.role === "admin") return line;
  return null;
}

function scopedOrdersForLine(context: FeatureRequestContext, lineId: string) {
  return context.db.production_orders.filter(
    (order) => order.line_id === lineId && order.status !== "cancelled",
  );
}

function handleLineSummary(context: FeatureRequestContext, lineId: string): MockHandlerResponse {
  const line = scopedLine(context, lineId);
  if (!line) return fail(403, "FORBIDDEN", "You do not have access to this line summary.");
  const date = queryValue(context.request, "date") ?? todayDateOnly();
  const workers = context.db.users.filter(
    (user) => user.role === "worker" && user.line_id === line.id && user.is_active,
  );
  const workersOnShift = workers.filter(
    (worker) => worker.shift === context.user.shift || context.user.role !== "supervisor",
  ).length;
  const orders = scopedOrdersForLine(context, line.id).filter(
    (order) => order.status === "pending" || order.status === "in_progress",
  );
  const logs = context.db.work_and_output_logs.filter(
    (log) => log.line_id === line.id && log.work_date === date,
  );
  const target = orders.reduce((sum, order) => sum + order.target_quantity, 0);
  const actual = orders.reduce(
    (sum, order) => sum + computeCompletedQuantity(context.db, order.id),
    0,
  );
  const pendingReviews = context.db.work_and_output_logs.filter(
    (log) => log.line_id === line.id && log.status === "submitted",
  ).length;
  const openIssues = context.db.line_issues.filter(
    (issue) => issue.line_id === line.id && issue.status === "open",
  ).length;
  const preview = logs
    .filter((log) => log.status === "submitted")
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
    .slice(0, 5)
    .map((log) => toWorkLogWithRelations(context.db, log));
  const response: LineSummaryResponse = {
    workers_on_shift: workersOnShift,
    orders_in_progress: orders.filter((order) => order.status === "in_progress").length,
    pending_reviews: pendingReviews,
    open_issues: openIssues,
    target_vs_actual: { target, actual },
    review_queue_preview: preview,
  };
  return ok(response);
}

function handleLineTeam(context: FeatureRequestContext, lineId: string): MockHandlerResponse {
  const line = scopedLine(context, lineId);
  if (!line) return fail(403, "FORBIDDEN", "You do not have access to this line team.");
  const date = queryValue(context.request, "date") ?? todayDateOnly();
  const shift = queryValue(context.request, "shift");
  let users = context.db.users.filter(
    (user) => user.line_id === line.id && user.is_active && user.role !== "supervisor",
  );
  if (shift) users = users.filter((user) => user.shift === shift);
  const items = users
    .map((user) => {
      const attendance = context.db.attendance_records.find(
        (record) => record.user_id === user.id && record.work_date === date,
      );
      const status = attendanceStatusFor(context.db, user.id, date);
      return {
        user_id: user.id,
        full_name: user.full_name,
        role: user.role,
        shift: user.shift,
        line_id: user.line_id,
        line_name: line.name,
        attendance_status: status,
        clock_in: attendance?.clock_in ?? null,
        clock_out: attendance?.clock_out ?? null,
      };
    })
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const response: LineTeamResponse = { items };
  return ok(response);
}

function handleAssignments(context: FeatureRequestContext): MockHandlerResponse {
  if (!["supervisor", "admin", "dept_head", "plant_manager"].includes(context.user.role))
    return fail(403, "FORBIDDEN", "You do not have access to assignments.");
  const { page, pageSize } = parsePagination(context.request, 20);
  let rows = context.db.production_assignments;
  if (context.user.role === "supervisor")
    rows = rows.filter((row) => row.line_id === context.user.line_id);
  if (context.user.role === "dept_head")
    rows = rows.filter((row) =>
      context.db.production_orders.some(
        (order) =>
          order.id === row.production_order_id &&
          order.department_id === context.user.department_id,
      ),
    );
  const status = queryValue(context.request, "status");
  const workerId = queryValue(context.request, "worker_id");
  const orderId = queryValue(context.request, "production_order_id");
  if (status) rows = rows.filter((row) => row.status === status);
  if (workerId) rows = rows.filter((row) => row.worker_id === workerId);
  if (orderId) rows = rows.filter((row) => row.production_order_id === orderId);
  const items = rows
    .slice()
    .sort((a, b) => b.assigned_at.localeCompare(a.assigned_at))
    .map((row) => toAssignmentWithRelations(context.db, row));
  return ok(paginate(items, page, pageSize));
}

function handleCreateAssignment(context: FeatureRequestContext): MockHandlerResponse {
  if (context.user.role !== "supervisor" && context.user.role !== "admin")
    return fail(403, "FORBIDDEN", "Only supervisors and admins can assign work.");
  const parsed = createAssignmentPayloadSchema.safeParse(context.request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: CreateAssignmentRequest = parsed.data;
  const order = context.db.production_orders.find(
    (item) => item.id === payload.production_order_id,
  );
  const worker = context.db.users.find((item) => item.id === payload.worker_id);
  if (!order || order.status === "completed" || order.status === "cancelled")
    return validationFail({
      production_order_id: "Choose an active production order.",
    });
  if (context.user.role === "supervisor" && order.line_id !== context.user.line_id)
    return fail(403, "FORBIDDEN", "You can only assign work on your line.");
  if (!worker || worker.role !== "worker" || !worker.is_active || worker.line_id !== order.line_id)
    return validationFail({
      worker_id: "Choose an active worker on this line.",
    });
  const remaining = Math.max(
    0,
    order.target_quantity - computeCompletedQuantity(context.db, order.id),
  );
  const assigned = context.db.production_assignments
    .filter((item) => item.production_order_id === order.id && item.status === "assigned")
    .reduce((sum, item) => sum + item.unit_target, 0);
  if (payload.unit_target > remaining - assigned)
    return fail(409, "CONFLICT", "Unit target exceeds the remaining order quantity.");
  const timestamp = new Date().toISOString();
  const assignment: ProductionAssignment = {
    id: crypto.randomUUID(),
    production_order_id: order.id,
    worker_id: worker.id,
    line_id: order.line_id,
    unit_target: payload.unit_target,
    status: "assigned",
    assigned_by: context.user.id,
    assigned_at: timestamp,
    completed_at: null,
  };
  context.db.production_assignments.push(assignment);
  context.db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: context.user.id,
    actor_name: context.user.full_name,
    actor_role: context.user.role,
    action: "assignment.created",
    table_name: "production_assignments",
    target_id: assignment.id,
    details: {
      order_number: order.order_number,
      worker_id: worker.id,
      unit_target: payload.unit_target,
    },
    created_at: timestamp,
  });
  if (order.status === "pending") {
    order.status = "in_progress";
    order.updated_at = timestamp;
    context.db.audit_logs.push({
      id: crypto.randomUUID(),
      actor_id: context.user.id,
      actor_name: context.user.full_name,
      actor_role: context.user.role,
      action: "order.started",
      table_name: "production_orders",
      target_id: order.id,
      details: { order_number: order.order_number },
      created_at: timestamp,
    });
  }
  saveMockDatabase(context.db);
  return ok(toAssignmentWithRelations(context.db, assignment), 201);
}

function handleWorkLogs(context: FeatureRequestContext): MockHandlerResponse {
  if (
    !["supervisor", "admin", "qc_inspector", "plant_manager", "dept_head"].includes(
      context.user.role,
    )
  )
    return fail(403, "FORBIDDEN", "You do not have access to work logs.");
  const { page, pageSize } = parsePagination(context.request, 20);
  const status = queryValue(context.request, "status");
  const workerId = queryValue(context.request, "worker_id");
  const batch = queryValue(context.request, "batch");
  const search = queryValue(context.request, "search");
  let rows = context.db.work_and_output_logs;
  if (context.user.role === "supervisor")
    rows = rows.filter((row) => row.line_id === context.user.line_id);
  if (context.user.role === "dept_head")
    rows = rows.filter((row) =>
      context.db.production_orders.some(
        (order) =>
          order.id === row.production_order_id &&
          order.department_id === context.user.department_id,
      ),
    );
  if (status) rows = rows.filter((row) => row.status === status);
  if (workerId) rows = rows.filter((row) => row.worker_id === workerId);
  if (batch) rows = rows.filter((row) => includesInsensitive(row.batch_code, batch));
  if (search)
    rows = rows.filter(
      (row) =>
        includesInsensitive(row.batch_code, search) ||
        includesInsensitive(toWorkLogWithRelations(context.db, row).order_number, search) ||
        includesInsensitive(row.worker_id, search),
    );
  const items = sortBySubmittedAtDesc(rows).map((row) => toWorkLogWithRelations(context.db, row));
  return ok(paginate(items, page, pageSize));
}

function handleReviewWorkLog(
  context: FeatureRequestContext,
  id: string,
  approve: boolean,
): MockHandlerResponse {
  if (context.user.role !== "supervisor" && context.user.role !== "admin")
    return fail(403, "FORBIDDEN", "Only supervisors and admins can review work logs.");
  const log = context.db.work_and_output_logs.find((item) => item.id === id);
  if (!log) return fail(404, "NOT_FOUND", "Work log not found.");
  if (context.user.role === "supervisor" && log.line_id !== context.user.line_id)
    return fail(403, "FORBIDDEN", "You can only review logs on your line.");
  if (log.status !== "submitted")
    return fail(409, "CONFLICT", "This work log has already been reviewed.");
  if (log.worker_id === context.user.id)
    return fail(403, "FORBIDDEN", "You cannot review your own work log.");
  const timestamp = new Date().toISOString();
  if (approve) {
    log.status = "approved";
    log.rejection_reason = null;
    context.db.audit_logs.push({
      id: crypto.randomUUID(),
      actor_id: context.user.id,
      actor_name: context.user.full_name,
      actor_role: context.user.role,
      action: "work_log.approved",
      table_name: "work_and_output_logs",
      target_id: log.id,
      details: { units_completed: log.units_completed },
      created_at: timestamp,
    });
  } else {
    const parsed = reviewWorkLogRejectSchema.safeParse(context.request.body);
    if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
    log.status = "rejected";
    log.rejection_reason = parsed.data.reason;
    context.db.audit_logs.push({
      id: crypto.randomUUID(),
      actor_id: context.user.id,
      actor_name: context.user.full_name,
      actor_role: context.user.role,
      action: "work_log.rejected",
      table_name: "work_and_output_logs",
      target_id: log.id,
      details: { reason: parsed.data.reason },
      created_at: timestamp,
    });
  }
  log.reviewed_by = context.user.id;
  log.reviewed_at = timestamp;
  saveMockDatabase(context.db);
  return ok(toWorkLogWithRelations(context.db, log));
}

function handleMaterialRequests(context: FeatureRequestContext): MockHandlerResponse {
  if (
    !["supervisor", "admin", "dept_head", "plant_manager", "inventory_manager"].includes(
      context.user.role,
    )
  )
    return fail(403, "FORBIDDEN", "You do not have access to material requests.");
  const { page, pageSize } = parsePagination(context.request, 20);
  let rows = context.db.material_requests;
  if (context.user.role === "supervisor")
    rows = rows.filter((row) => row.line_id === context.user.line_id);
  if (context.user.role === "dept_head")
    rows = rows.filter((row) =>
      context.db.production_orders.some(
        (order) =>
          order.id === row.production_order_id &&
          order.department_id === context.user.department_id,
      ),
    );
  const status = queryValue(context.request, "status");
  if (status) rows = rows.filter((row) => row.status === status);
  const items = sortByCreatedAtDesc(rows).map((row) => mapMaterialRequest(context.db, row));
  return ok(paginate(items, page, pageSize));
}

function handleCreateMaterialRequest(context: FeatureRequestContext): MockHandlerResponse {
  if (context.user.role !== "supervisor" && context.user.role !== "admin")
    return fail(403, "FORBIDDEN", "Only supervisors and admins can request materials.");
  const parsed = createMaterialRequestPayloadSchema.safeParse(context.request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: CreateMaterialRequestRequest = parsed.data;
  const order = context.db.production_orders.find(
    (item) => item.id === payload.production_order_id,
  );
  const item = context.db.inventory_items.find(
    (inventoryItem) => inventoryItem.id === payload.inventory_item_id,
  );
  if (!order || order.status === "completed" || order.status === "cancelled")
    return validationFail({
      production_order_id: "Choose an active production order.",
    });
  if (context.user.role === "supervisor" && order.line_id !== context.user.line_id)
    return fail(403, "FORBIDDEN", "You can only request materials for your line.");
  if (!item || item.item_type !== "raw_material")
    return validationFail({ inventory_item_id: "Choose a raw material item." });
  const timestamp = new Date().toISOString();
  const requestRow: MockDatabase["material_requests"][number] = {
    id: crypto.randomUUID(),
    production_order_id: order.id,
    inventory_item_id: item.id,
    requested_by: context.user.id,
    line_id: order.line_id,
    quantity_requested: payload.quantity_requested,
    quantity_issued: 0,
    status: "requested",
    rejection_reason: null,
    notes: payload.notes ?? null,
    created_at: timestamp,
    updated_at: timestamp,
    decided_by: null,
  };
  context.db.material_requests.push(requestRow);
  context.db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: context.user.id,
    actor_name: context.user.full_name,
    actor_role: context.user.role,
    action: "material_request.created",
    table_name: "material_requests",
    target_id: requestRow.id,
    details: {
      order_number: order.order_number,
      quantity_requested: payload.quantity_requested,
    },
    created_at: timestamp,
  });
  saveMockDatabase(context.db);
  return ok(mapMaterialRequest(context.db, requestRow), 201);
}

function handleLineIssues(context: FeatureRequestContext): MockHandlerResponse {
  if (!["supervisor", "admin", "dept_head", "plant_manager"].includes(context.user.role))
    return fail(403, "FORBIDDEN", "You do not have access to line issues.");
  const { page, pageSize } = parsePagination(context.request, 20);
  let rows = context.db.line_issues;
  if (context.user.role === "supervisor")
    rows = rows.filter((row) => row.line_id === context.user.line_id);
  if (context.user.role === "dept_head")
    rows = rows.filter((row) =>
      context.db.production_lines.some(
        (line) => line.id === row.line_id && line.department_id === context.user.department_id,
      ),
    );
  const status = queryValue(context.request, "status");
  const severity = queryValue(context.request, "severity");
  const issueType = queryValue(context.request, "issue_type");
  const lineId = queryValue(context.request, "line_id");
  const escalated = queryValue(context.request, "escalated");
  if (status) rows = rows.filter((row) => row.status === status);
  if (severity) rows = rows.filter((row) => row.severity === severity);
  if (issueType) rows = rows.filter((row) => row.issue_type === issueType);
  if (lineId) rows = rows.filter((row) => row.line_id === lineId);
  if (escalated === "true") rows = rows.filter((row) => row.escalated);
  if (escalated === "false") rows = rows.filter((row) => !row.escalated);
  const items = sortByCreatedAtDesc(rows).map((row) => toLineIssueWithRelations(context.db, row));
  return ok(paginate(items, page, pageSize));
}

function handleCreateLineIssue(context: FeatureRequestContext): MockHandlerResponse {
  if (context.user.role !== "supervisor" && context.user.role !== "admin")
    return fail(403, "FORBIDDEN", "Only supervisors and admins can report line issues.");
  const parsed = createLineIssuePayloadSchema.safeParse(context.request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: CreateLineIssueRequest = parsed.data;
  const line = scopedLine(context, payload.line_id ?? context.user.line_id ?? undefined);
  if (!line) return fail(403, "FORBIDDEN", "Choose a line you can access.");
  if (context.user.role === "supervisor" && line.id !== context.user.line_id)
    return fail(403, "FORBIDDEN", "You can only report issues on your line.");
  const timestamp = new Date().toISOString();
  const issue: MockDatabase["line_issues"][number] = {
    id: crypto.randomUUID(),
    line_id: line.id,
    production_order_id: payload.production_order_id ?? null,
    issue_type: payload.issue_type,
    severity: payload.severity,
    title: payload.title ?? null,
    notes: payload.notes,
    status: "open",
    escalated: false,
    escalation_note: null,
    escalated_at: null,
    resolution_note: null,
    reported_by: context.user.id,
    resolved_by: null,
    created_at: timestamp,
    resolved_at: null,
  };
  context.db.line_issues.push(issue);
  context.db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: context.user.id,
    actor_name: context.user.full_name,
    actor_role: context.user.role,
    action: "line_issue.created",
    table_name: "line_issues",
    target_id: issue.id,
    details: { line_id: line.id, severity: issue.severity },
    created_at: timestamp,
  });
  saveMockDatabase(context.db);
  return ok(toLineIssueWithRelations(context.db, issue), 201);
}

function handleResolveLineIssue(context: FeatureRequestContext, id: string): MockHandlerResponse {
  const issue = context.db.line_issues.find((item) => item.id === id);
  if (!issue) return fail(404, "NOT_FOUND", "Line issue not found.");
  if (!["supervisor", "admin", "dept_head"].includes(context.user.role))
    return fail(403, "FORBIDDEN", "You cannot resolve this issue.");
  if (context.user.role === "supervisor" && issue.line_id !== context.user.line_id)
    return fail(403, "FORBIDDEN", "You can only resolve issues on your line.");
  if (context.user.role === "dept_head") {
    const line = context.db.production_lines.find((item) => item.id === issue.line_id);
    if (!line || line.department_id !== context.user.department_id)
      return fail(403, "FORBIDDEN", "You can only resolve issues in your department.");
  }
  if (issue.status !== "open") return fail(409, "CONFLICT", "This issue is already resolved.");
  const parsed = resolveLineIssuePayloadSchema.safeParse(context.request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const timestamp = new Date().toISOString();
  issue.status = "resolved";
  issue.resolution_note = parsed.data.resolution_note;
  issue.resolved_by = context.user.id;
  issue.resolved_at = timestamp;
  context.db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: context.user.id,
    actor_name: context.user.full_name,
    actor_role: context.user.role,
    action: "line_issue.resolved",
    table_name: "line_issues",
    target_id: issue.id,
    details: { resolution_note: parsed.data.resolution_note },
    created_at: timestamp,
  });
  saveMockDatabase(context.db);
  return ok(toLineIssueWithRelations(context.db, issue));
}

function handleEscalateLineIssue(context: FeatureRequestContext, id: string): MockHandlerResponse {
  const issue = context.db.line_issues.find((item) => item.id === id);
  if (!issue) return fail(404, "NOT_FOUND", "Line issue not found.");
  if (!["supervisor", "admin"].includes(context.user.role)) {
    return fail(403, "FORBIDDEN", "Only supervisors and admins can escalate issues.");
  }
  if (context.user.role === "supervisor" && issue.line_id !== context.user.line_id) {
    return fail(403, "FORBIDDEN", "You can only escalate issues on your line.");
  }
  if (issue.status !== "open") {
    return fail(409, "CONFLICT", "Only open issues can be escalated.");
  }
  if (issue.escalated) {
    return fail(409, "CONFLICT", "This issue has already been escalated.");
  }
  const body = context.request.body as { note?: string } | undefined;
  const note = typeof body?.note === "string" ? body.note.trim() : "";
  if (note.length > 300) {
    return validationFail({ note: "Escalation note must be at most 300 characters." });
  }
  const timestamp = new Date().toISOString();
  issue.escalated = true;
  issue.escalated_at = timestamp;
  issue.escalation_note = note.length > 0 ? note : null;
  context.db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: context.user.id,
    actor_name: context.user.full_name,
    actor_role: context.user.role,
    action: "line_issue.escalated",
    table_name: "line_issues",
    target_id: issue.id,
    details: { escalation_note: issue.escalation_note },
    created_at: timestamp,
  });
  saveMockDatabase(context.db);
  return ok(toLineIssueWithRelations(context.db, issue));
}

function handleWorkerShift(context: FeatureRequestContext): MockHandlerResponse {
  const { db, user } = context;
  const date = queryValue(context.request, "date") ?? todayDateOnly();
  const attendance = db.attendance_records.find(
    (record) => record.user_id === user.id && record.work_date === date,
  );
  const line = user.line_id
    ? db.production_lines.find((item) => item.id === user.line_id)
    : undefined;
  const clockIn = attendance?.clock_in ?? null;
  const clockOut = attendance?.clock_out ?? null;
  const elapsedMinutes =
    clockIn && !clockOut
      ? Math.max(0, Math.floor((Date.now() - new Date(clockIn).getTime()) / 60000))
      : 0;
  const response: WorkerShiftResponse = {
    work_date: date,
    shift: user.shift,
    clocked_in: Boolean(clockIn && !clockOut),
    clock_in: clockIn,
    clock_out: clockOut,
    elapsed_minutes: elapsedMinutes,
    line_name: line?.name ?? null,
  };
  return ok(response);
}

function handleWorkerTasks(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (user.role !== "worker") return fail(403, "FORBIDDEN", "Only workers can view their tasks.");
  const { page, pageSize } = parsePagination(request, 20);
  const status = queryValue(request, "status");
  let rows = db.production_assignments.filter((assignment) => assignment.worker_id === user.id);
  if (status) rows = rows.filter((assignment) => assignment.status === status);
  const items = rows
    .slice()
    .sort((a, b) => b.assigned_at.localeCompare(a.assigned_at))
    .map((assignment) => toAssignmentWithRelations(db, assignment));
  return ok(paginate(items, page, pageSize));
}

function handleCompleteTask(
  context: FeatureRequestContext,
  assignmentId: string,
): MockHandlerResponse {
  const { db, user } = context;
  if (user.role !== "worker") return fail(403, "FORBIDDEN", "Only workers can complete tasks.");
  const assignment = db.production_assignments.find((item) => item.id === assignmentId);
  if (!assignment || assignment.worker_id !== user.id)
    return fail(404, "NOT_FOUND", "Assignment not found.");
  if (assignment.status !== "assigned")
    return fail(409, "CONFLICT", "This assignment is already completed or cancelled.");
  const hasSubmission = db.work_and_output_logs.some(
    (item) =>
      item.assignment_id === assignment.id &&
      (item.status === "submitted" || item.status === "approved"),
  );
  if (!hasSubmission) return fail(409, "CONFLICT", "Submit your output first.");
  assignment.status = "done";
  assignment.completed_at = new Date().toISOString();
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "assignment.completed",
    table_name: "production_assignments",
    target_id: assignment.id,
    details: {
      order_id: assignment.production_order_id,
      unit_target: assignment.unit_target,
    },
    created_at: new Date().toISOString(),
  });
  saveMockDatabase(db);
  return ok(toAssignmentWithRelations(db, assignment));
}

function handleWorkerSubmissions(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (user.role !== "worker")
    return fail(403, "FORBIDDEN", "Only workers can view their submissions.");
  const { page, pageSize } = parsePagination(request, 20);
  const status = queryValue(request, "status");
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  let rows = db.work_and_output_logs.filter((log) => log.worker_id === user.id);
  if (status) rows = rows.filter((log) => log.status === status);
  if (dateFrom) rows = rows.filter((log) => log.work_date >= dateFrom);
  if (dateTo) rows = rows.filter((log) => log.work_date <= dateTo);
  const items = sortBySubmittedAtDesc(rows).map((log) => {
    const withRelations = toWorkLogWithRelations(db, log);
    const inspection = getLatestInspectionForLog(db, log.id);
    return { ...withRelations, qc_result: inspection?.result ?? null };
  });
  return ok(paginate(items, page, pageSize));
}

function handleCreateWorkLog(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (user.role !== "worker") return fail(403, "FORBIDDEN", "Only workers can submit output.");
  const parsed = createWorkLogPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: CreateWorkLogRequest = parsed.data;
  const order = db.production_orders.find((item) => item.id === payload.production_order_id);
  if (!order || order.status === "completed" || order.status === "cancelled")
    return validationFail({
      production_order_id: "Choose an active production order.",
    });
  if (order.sku_id !== payload.sku_id)
    return validationFail({ sku_id: "SKU must match the production order." });
  if (order.batch_code !== payload.batch_code)
    return validationFail({
      batch_code: "Batch code must match the production order.",
    });
  const assignment = db.production_assignments.find(
    (item) =>
      item.production_order_id === order.id &&
      item.worker_id === user.id &&
      item.status === "assigned",
  );
  if (!assignment) return fail(403, "FORBIDDEN", "You are not assigned to this order.");
  const workDate = payload.work_date ?? todayDateOnly();
  const today = todayDateOnly();
  const threeDaysAgo = addDaysDateOnly(today, -3);
  if (workDate > today) return validationFail({ work_date: "Work date cannot be in the future." });
  if (workDate < threeDaysAgo)
    return validationFail({
      work_date: "Work date cannot be more than 3 days ago.",
    });
  const existingLog = db.work_and_output_logs.find(
    (item) =>
      item.assignment_id === assignment.id &&
      item.work_date === workDate &&
      item.status !== "rejected",
  );
  if (existingLog)
    return fail(409, "CONFLICT", "You already have a submission for this assignment on this date.");
  const cumulativeUnits = db.work_and_output_logs
    .filter((item) => item.production_order_id === order.id && item.status !== "rejected")
    .reduce((sum, item) => sum + item.units_completed, 0);
  if (cumulativeUnits + payload.units_completed > order.target_quantity) {
    return fail(
      409,
      "CONFLICT",
      `Cumulative units would exceed the order target of ${order.target_quantity}.`,
    );
  }
  const attendance = db.attendance_records.find(
    (item) => item.user_id === user.id && item.work_date === workDate,
  );
  if (attendance && attendance.clock_out) {
    const clockIn = new Date(attendance.clock_in);
    const clockOut = new Date(attendance.clock_out);
    const netHours =
      (clockOut.getTime() - clockIn.getTime()) / (1000 * 60 * 60) - attendance.break_minutes / 60;
    if (payload.hours_worked > netHours) {
      return fail(
        409,
        "CONFLICT",
        `Hours worked cannot exceed net attendance hours (${netHours.toFixed(1)}h).`,
      );
    }
  }
  const timestamp = new Date().toISOString();
  const log: WorkAndOutputLog = {
    id: crypto.randomUUID(),
    production_order_id: order.id,
    assignment_id: assignment.id,
    worker_id: user.id,
    line_id: order.line_id,
    sku_id: order.sku_id,
    batch_code: order.batch_code,
    work_date: workDate,
    hours_worked: payload.hours_worked,
    target_quantity: assignment.unit_target,
    units_completed: payload.units_completed,
    notes: payload.notes ?? null,
    status: "submitted",
    rejection_reason: null,
    submitted_at: timestamp,
    reviewed_by: null,
    reviewed_at: null,
    created_at: timestamp,
  };
  db.work_and_output_logs.push(log);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "work_log.submitted",
    table_name: "work_and_output_logs",
    target_id: log.id,
    details: {
      order_number: order.order_number,
      batch_code: order.batch_code,
      units_completed: payload.units_completed,
    },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(toWorkLogWithRelations(db, log), 201);
}

function handleClockIn(context: FeatureRequestContext): MockHandlerResponse {
  const { db, user } = context;
  if (user.role !== "worker") return fail(403, "FORBIDDEN", "Only workers can clock in.");
  const today = todayDateOnly();
  const existing = db.attendance_records.find(
    (record) => record.user_id === user.id && !record.clock_out,
  );
  if (existing) return fail(409, "CONFLICT", "You already have an open shift. Clock out first.");
  const timestamp = new Date().toISOString();
  const record: AttendanceRecord = {
    id: crypto.randomUUID(),
    user_id: user.id,
    work_date: today,
    clock_in: timestamp,
    clock_out: null,
    break_minutes: 0,
    source: "clock",
    notes: null,
    created_at: timestamp,
    updated_at: timestamp,
  };
  db.attendance_records.push(record);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "attendance.clocked_in",
    table_name: "attendance_records",
    target_id: record.id,
    details: { work_date: today },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(record, 201);
}

function handleClockOut(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (user.role !== "worker") return fail(403, "FORBIDDEN", "Only workers can clock out.");
  const parsed = clockOutPayloadSchema.safeParse(request.body ?? {});
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const record = db.attendance_records.find((item) => item.user_id === user.id && !item.clock_out);
  if (!record) return fail(409, "CONFLICT", "No open clock-in found.");
  const timestamp = new Date().toISOString();
  const clockInTime = new Date(record.clock_in);
  const clockOutTime = new Date(timestamp);
  const shiftHours = (clockOutTime.getTime() - clockInTime.getTime()) / 3600000;
  let actualClockOut = timestamp;
  let notes = record.notes;
  if (shiftHours > 16) {
    actualClockOut = new Date(clockInTime.getTime() + 16 * 3600000).toISOString();
    notes = "Auto-capped at 16h; verify";
  }
  record.clock_out = actualClockOut;
  record.break_minutes = parsed.data.break_minutes ?? 0;
  record.notes = notes;
  record.updated_at = timestamp;
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "attendance.clocked_out",
    table_name: "attendance_records",
    target_id: record.id,
    details: {
      work_date: record.work_date,
      break_minutes: record.break_minutes,
      capped: shiftHours > 16,
    },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(record);
}

function handleMyAttendance(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (user.role !== "worker")
    return fail(403, "FORBIDDEN", "Only workers can view their attendance.");
  const { page, pageSize } = parsePagination(request, 20);
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  const includeSummary = queryValue(request, "include_summary") === "true";
  let rows = db.attendance_records.filter((record) => record.user_id === user.id);
  if (dateFrom) rows = rows.filter((record) => record.work_date >= dateFrom);
  if (dateTo) rows = rows.filter((record) => record.work_date <= dateTo);
  rows = rows.slice().sort((a, b) => b.work_date.localeCompare(a.work_date));
  const items = rows.map((record) => ({ ...record }));
  const paginated = paginate(items, page, pageSize);
  if (includeSummary) {
    const totalHours = rows.reduce((sum, record) => {
      if (!record.clock_out) return sum;
      const hours =
        (new Date(record.clock_out).getTime() - new Date(record.clock_in).getTime()) / 3600000 -
        record.break_minutes / 60;
      return sum + Math.max(0, hours);
    }, 0);
    const totalBreakMinutes = rows.reduce((sum, record) => sum + record.break_minutes, 0);
    return ok({
      ...paginated,
      summary: {
        total_hours: Math.round(totalHours * 100) / 100,
        total_break_minutes: totalBreakMinutes,
      },
    } satisfies AttendanceListResponse);
  }
  return ok(paginated);
}

function handleManualAttendance(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (user.role !== "worker")
    return fail(403, "FORBIDDEN", "Only workers can log manual attendance.");
  const parsed = manualAttendancePayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: ManualAttendanceRequest = parsed.data;
  const clockIn = new Date(payload.clock_in);
  const clockOut = new Date(payload.clock_out);
  if (clockOut <= clockIn)
    return validationFail({ clock_out: "Clock out must be after clock in." });
  const durationHours = (clockOut.getTime() - clockIn.getTime()) / 3600000;
  const netHours = durationHours - payload.break_minutes / 60;
  if (netHours <= 0 || netHours > 24)
    return validationFail({
      clock_out: "Shift duration minus break must be between 0 and 24 hours.",
    });
  const today = todayDateOnly();
  const sevenDaysAgo = addDaysDateOnly(today, -7);
  if (payload.work_date > today)
    return validationFail({ work_date: "Work date cannot be in the future." });
  if (payload.work_date < sevenDaysAgo)
    return validationFail({
      work_date: "Work date cannot be more than 7 days ago.",
    });
  const existing = db.attendance_records.find(
    (record) => record.user_id === user.id && record.work_date === payload.work_date,
  );
  if (existing) return fail(409, "CONFLICT", "An attendance record already exists for this date.");
  const timestamp = new Date().toISOString();
  const record: AttendanceRecord = {
    id: crypto.randomUUID(),
    user_id: user.id,
    work_date: payload.work_date,
    clock_in: payload.clock_in,
    clock_out: payload.clock_out,
    break_minutes: payload.break_minutes,
    source: "manual",
    notes: payload.notes ?? null,
    created_at: timestamp,
    updated_at: timestamp,
  };
  db.attendance_records.push(record);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "attendance.manual_logged",
    table_name: "attendance_records",
    target_id: record.id,
    details: { work_date: payload.work_date, source: "manual" },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(record, 201);
}

function handleQcSummary(context: FeatureRequestContext): MockHandlerResponse {
  const { db, user } = context;
  if (!["qc_inspector", "admin", "plant_manager"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to QC summary.");
  }
  const date = queryValue(context.request, "date") ?? todayDateOnly();
  const approvedLogs = db.work_and_output_logs.filter((log) => {
    if (log.status !== "approved") return false;
    const inspections = db.qc_inspections.filter((item) => item.work_log_id === log.id);
    const latest = inspections.sort((a, b) => b.inspected_at.localeCompare(a.inspected_at))[0];
    return !latest || latest.result === "hold_for_rework";
  });
  const awaitingInspection = approvedLogs.length;
  const todayInspections = getLatestInspections(db).filter((inspection) =>
    inspection.inspected_at.startsWith(date),
  );
  const inspectedToday = todayInspections.length;
  const passedToday = todayInspections.filter(
    (inspection) => inspection.result === "passed",
  ).length;
  const passRateToday = inspectedToday > 0 ? passedToday / inspectedToday : null;
  const defectsToday = todayInspections.reduce(
    (sum, inspection) => sum + inspection.defective_units,
    0,
  );
  const response: QcSummaryResponse = {
    awaiting_inspection: awaitingInspection,
    pass_rate_today: passRateToday,
    defects_today: defectsToday,
    inspected_today: inspectedToday,
  };
  return ok(response);
}

function handleQcQueue(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["qc_inspector", "admin", "plant_manager"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to the QC queue.");
  }
  const { page, pageSize } = parsePagination(request, 20);
  const search = queryValue(request, "search");
  const sort = queryValue(request, "sort") ?? "approved_at";
  const order = queryValue(request, "order") ?? "desc";
  let items: QcQueueItem[] = [];
  const approvedLogs = db.work_and_output_logs.filter((log) => {
    if (log.status !== "approved") return false;
    const inspections = db.qc_inspections.filter((item) => item.work_log_id === log.id);
    const latest = inspections.sort((a, b) => b.inspected_at.localeCompare(a.inspected_at))[0];
    return !latest || latest.result === "hold_for_rework";
  });
  for (const log of approvedLogs) {
    const order = db.production_orders.find((item) => item.id === log.production_order_id);
    const sku = db.products_skus.find((item) => item.id === log.sku_id);
    const worker = db.users.find((item) => item.id === log.worker_id);
    const line = db.production_lines.find((item) => item.id === log.line_id);
    if (!order || !sku || !worker || !line) continue;
    const inspections = db.qc_inspections.filter((item) => item.work_log_id === log.id);
    const latest = inspections.sort((a, b) => b.inspected_at.localeCompare(a.inspected_at))[0];
    items.push({
      work_log_id: log.id,
      production_order_id: order.id,
      batch_code: log.batch_code,
      sku_id: sku.id,
      sku_name: sku.name,
      worker_name: worker.full_name,
      line_name: line.name,
      approved_units: log.units_completed,
      approved_at: log.reviewed_at ?? log.submitted_at,
      target_quantity: log.target_quantity,
      is_reinspection: Boolean(latest && latest.result === "hold_for_rework"),
    });
  }
  if (search) {
    const lower = search.toLowerCase();
    items = items.filter(
      (item) =>
        item.batch_code.toLowerCase().includes(lower) ||
        item.sku_name.toLowerCase().includes(lower) ||
        item.worker_name.toLowerCase().includes(lower),
    );
  }
  items.sort((a, b) => {
    const aVal =
      sort === "batch_code" ? a.batch_code : sort === "worker_name" ? a.worker_name : a.approved_at;
    const bVal =
      sort === "batch_code" ? b.batch_code : sort === "worker_name" ? b.worker_name : b.approved_at;
    const comparison = String(aVal).localeCompare(String(bVal));
    return order === "asc" ? comparison : -comparison;
  });
  const response: QcQueueResponse = paginate(items, page, pageSize);
  return ok(response);
}

function handleQcQueueDetail(context: FeatureRequestContext, logId: string): MockHandlerResponse {
  const { db, user } = context;
  if (!["qc_inspector", "admin"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to QC queue details.");
  }
  const log = db.work_and_output_logs.find((item) => item.id === logId);
  if (!log) return fail(404, "NOT_FOUND", "Work log not found.");
  if (log.status !== "approved")
    return fail(409, "CONFLICT", "This work log is not approved for inspection.");
  const inspections = db.qc_inspections.filter((item) => item.work_log_id === logId);
  const latestInspection = inspections.sort((a, b) =>
    b.inspected_at.localeCompare(a.inspected_at),
  )[0];
  const alreadyInspected = Boolean(
    latestInspection && latestInspection.result !== "hold_for_rework",
  );
  const order = db.production_orders.find((item) => item.id === log.production_order_id);
  const sku = db.products_skus.find((item) => item.id === log.sku_id);
  if (!order || !sku) return fail(404, "NOT_FOUND", "Related order or SKU not found.");
  const response: QcQueueDetailResponse = {
    work_log: toWorkLogWithRelations(db, log),
    order: toOrderWithRelations(db, order),
    sku: toSkuWithRelations(db, sku),
    already_inspected: alreadyInspected,
    inspection: latestInspection ? toQcInspectionWithRelations(db, latestInspection) : undefined,
    is_reinspection: Boolean(latestInspection && latestInspection.result === "hold_for_rework"),
  };
  return ok(response);
}

function handleCreateQcInspection(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["qc_inspector", "admin"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "Only QC inspectors and admins can create inspections.");
  }
  const parsed = createQcInspectionPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: CreateQcInspectionRequest = parsed.data;
  const log = db.work_and_output_logs.find((item) => item.id === payload.work_log_id);
  if (!log) return fail(404, "NOT_FOUND", "Work log not found.");
  if (log.status !== "approved")
    return fail(409, "CONFLICT", "This work log is not approved for inspection.");
  const existingInspections = db.qc_inspections.filter(
    (item) => item.work_log_id === payload.work_log_id,
  );
  const latestInspection = existingInspections.sort((a, b) =>
    b.inspected_at.localeCompare(a.inspected_at),
  )[0];
  if (latestInspection && latestInspection.result !== "hold_for_rework") {
    return fail(
      409,
      "CONFLICT",
      "This work log has already been inspected and cannot be re-inspected.",
    );
  }
  if (payload.passed_units + payload.defective_units !== log.units_completed) {
    return validationFail({
      passed_units: "Passed plus defective units must equal submitted units.",
    });
  }
  const timestamp = new Date().toISOString();
  const inspection: QcInspection = {
    id: crypto.randomUUID(),
    work_log_id: log.id,
    production_order_id: log.production_order_id,
    batch_code: log.batch_code,
    sku_id: log.sku_id,
    submitted_units: log.units_completed,
    passed_units: payload.passed_units,
    defective_units: payload.defective_units,
    defect_reason: payload.defect_reason ?? null,
    defect_notes: payload.defect_notes ?? null,
    result: payload.result,
    inspector_id: user.id,
    inspected_at: timestamp,
    received_into_stock: false,
    created_at: timestamp,
  };
  db.qc_inspections.push(inspection);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "qc.inspected",
    table_name: "qc_inspections",
    target_id: inspection.id,
    details: {
      work_log_id: log.id,
      result: payload.result,
      passed_units: payload.passed_units,
      defective_units: payload.defective_units,
    },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(toQcInspectionWithRelations(db, inspection), 201);
}

function handleQcInspections(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (
    ![
      "qc_inspector",
      "admin",
      "plant_manager",
      "dept_head",
      "supervisor",
      "inventory_manager",
    ].includes(user.role)
  ) {
    return fail(403, "FORBIDDEN", "You do not have access to QC inspections.");
  }
  const { page, pageSize } = parsePagination(request, 20);
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  const batch = queryValue(request, "batch");
  const inspectorId = queryValue(request, "inspector_id");
  const result = queryValue(request, "result");
  const sort = queryValue(request, "sort") ?? "inspected_at";
  const order = queryValue(request, "order") ?? "desc";
  let rows = db.qc_inspections;
  if (user.role === "dept_head") {
    rows = rows.filter((item) => {
      const order = db.production_orders.find((o) => o.id === item.production_order_id);
      return order?.department_id === user.department_id;
    });
  }
  if (user.role === "supervisor") {
    rows = rows.filter((item) => {
      const order = db.production_orders.find((o) => o.id === item.production_order_id);
      return order?.line_id === user.line_id;
    });
  }
  if (dateFrom) rows = rows.filter((item) => item.inspected_at.slice(0, 10) >= dateFrom);
  if (dateTo) rows = rows.filter((item) => item.inspected_at.slice(0, 10) <= dateTo);
  if (batch) rows = rows.filter((item) => includesInsensitive(item.batch_code, batch));
  if (inspectorId) rows = rows.filter((item) => item.inspector_id === inspectorId);
  if (result) rows = rows.filter((item) => item.result === result);
  rows = rows.slice().sort((a, b) => {
    const aVal =
      sort === "batch_code" ? a.batch_code : sort === "result" ? a.result : a.inspected_at;
    const bVal =
      sort === "batch_code" ? b.batch_code : sort === "result" ? b.result : b.inspected_at;
    const comparison = String(aVal).localeCompare(String(bVal));
    return order === "asc" ? comparison : -comparison;
  });
  const items = rows.map((item) => toQcInspectionWithRelations(db, item));
  return ok(paginate(items, page, pageSize));
}

function handleQcDefectTrend(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["qc_inspector", "admin", "plant_manager", "dept_head", "supervisor"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to defect trends.");
  }
  const dateFrom = queryValue(request, "date_from") ?? todayDateOnly();
  const dateTo = queryValue(request, "date_to") ?? todayDateOnly();
  const groupBy = queryValue(request, "group_by") ?? "day";
  const departmentId = queryValue(request, "department_id");
  const lineId = queryValue(request, "line_id");
  let inspections = getLatestInspections(db).filter((item) => {
    const date = item.inspected_at.slice(0, 10);
    return date >= dateFrom && date <= dateTo;
  });
  if (departmentId) {
    inspections = inspections.filter((item) => {
      const order = db.production_orders.find((o) => o.id === item.production_order_id);
      return order?.department_id === departmentId;
    });
  }
  if (lineId) {
    inspections = inspections.filter((item) => {
      const order = db.production_orders.find((o) => o.id === item.production_order_id);
      return order?.line_id === lineId;
    });
  }
  const grouped = new Map<string, { defective: number; inspected: number }>();
  for (const inspection of inspections) {
    const date = inspection.inspected_at.slice(0, 10);
    const key = groupBy === "week" ? getWeekStart(date) : date;
    const existing = grouped.get(key) ?? { defective: 0, inspected: 0 };
    existing.defective += inspection.defective_units;
    existing.inspected += inspection.submitted_units;
    grouped.set(key, existing);
  }
  const items = Array.from(grouped.entries())
    .map(([date, data]) => ({
      date,
      defective_units: data.defective,
      inspected_units: data.inspected,
      defect_rate: data.inspected > 0 ? data.defective / data.inspected : 0,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const response: QcDefectTrendResponse = { items };
  return ok(response);
}

function getWeekStart(date: string): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().slice(0, 10);
}

function handleQcTopDefects(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["qc_inspector", "admin", "plant_manager", "dept_head"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to top defects.");
  }
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  const limit = Math.min(20, Math.max(1, parseInt(queryValue(request, "limit") ?? "5", 10)));
  let inspections = getLatestInspections(db).filter(
    (item) => item.defective_units > 0 && item.defect_reason,
  );
  if (dateFrom)
    inspections = inspections.filter((item) => item.inspected_at.slice(0, 10) >= dateFrom);
  if (dateTo) inspections = inspections.filter((item) => item.inspected_at.slice(0, 10) <= dateTo);
  if (user.role === "dept_head") {
    inspections = inspections.filter((item) => {
      const order = db.production_orders.find((o) => o.id === item.production_order_id);
      return order?.department_id === user.department_id;
    });
  }
  const grouped = new Map<string, { defective: number; count: number }>();
  for (const inspection of inspections) {
    const reason = inspection.defect_reason!;
    const existing = grouped.get(reason) ?? { defective: 0, count: 0 };
    existing.defective += inspection.defective_units;
    existing.count += 1;
    grouped.set(reason, existing);
  }
  const items = Array.from(grouped.entries())
    .map(([reason, data]) => ({
      defect_reason: reason,
      defective_units: data.defective,
      inspection_count: data.count,
    }))
    .sort((a, b) => b.defective_units - a.defective_units)
    .slice(0, limit);
  const response: QcTopDefectsResponse = { items };
  return ok(response);
}

function handleInventorySummary(context: FeatureRequestContext): MockHandlerResponse {
  const { db, user } = context;
  if (!["inventory_manager", "admin", "plant_manager"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to inventory summary.");
  }
  const date = queryValue(context.request, "date") ?? todayDateOnly();
  const lowStockItems = db.inventory_items.filter(
    (item) => item.quantity_on_hand <= item.reorder_level,
  ).length;
  const pendingMaterialRequests = db.material_requests.filter(
    (request) => request.status === "requested",
  ).length;
  const finishedGoodsReceivedToday = db.qc_inspections.filter(
    (inspection) =>
      inspection.result === "passed" &&
      inspection.inspected_at.startsWith(date) &&
      inspection.received_into_stock,
  ).length;
  const dispatchesToday = db.dispatch_logs.filter((log) =>
    log.dispatched_at.startsWith(date),
  ).length;
  const response: InventorySummaryResponse = {
    low_stock_items: lowStockItems,
    pending_material_requests: pendingMaterialRequests,
    finished_goods_received_today: finishedGoodsReceivedToday,
    dispatches_today: dispatchesToday,
  };
  return ok(response);
}

function handleInventoryItems(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin", "plant_manager", "supervisor"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to inventory items.");
  }
  const { page, pageSize } = parsePagination(request, 20);
  const itemType = queryValue(request, "item_type");
  const search = queryValue(request, "search");
  const skuId = queryValue(request, "sku_id");
  const lowStock = queryValue(request, "low_stock") === "true";
  const sort = queryValue(request, "sort") ?? "name";
  const order = queryValue(request, "order") ?? "asc";
  let rows = db.inventory_items;
  if (itemType) rows = rows.filter((item) => item.item_type === itemType);
  if (skuId) rows = rows.filter((item) => item.sku_id === skuId);
  if (lowStock) rows = rows.filter((item) => item.quantity_on_hand <= item.reorder_level);
  if (search) {
    const lower = search.toLowerCase();
    rows = rows.filter(
      (item) =>
        item.name.toLowerCase().includes(lower) ||
        item.code.toLowerCase().includes(lower) ||
        item.location?.toLowerCase().includes(lower),
    );
  }
  rows = rows.slice().sort((a, b) => {
    const aVal =
      sort === "quantity_on_hand"
        ? a.quantity_on_hand
        : sort === "reorder_level"
          ? a.reorder_level
          : a.name;
    const bVal =
      sort === "quantity_on_hand"
        ? b.quantity_on_hand
        : sort === "reorder_level"
          ? b.reorder_level
          : b.name;
    const comparison =
      typeof aVal === "number" && typeof bVal === "number"
        ? aVal - bVal
        : String(aVal).localeCompare(String(bVal));
    return order === "asc" ? comparison : -comparison;
  });
  const items = rows.map((item) => toInventoryItemWithRelations(db, item));
  return ok(paginate(items, page, pageSize));
}

function handleReceiveSupply(context: FeatureRequestContext, itemId: string): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "Only inventory managers and admins can receive supply.");
  }
  const parsed = receiveSupplyPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: ReceiveSupplyRequest = parsed.data;
  const item = db.inventory_items.find((inventoryItem) => inventoryItem.id === itemId);
  if (!item) return fail(404, "NOT_FOUND", "Inventory item not found.");
  if (item.item_type !== "raw_material")
    return validationFail({ item: "Only raw materials can receive supply." });
  const timestamp = new Date().toISOString();
  item.quantity_on_hand += payload.quantity;
  item.updated_at = timestamp;
  const movement: StockMovement = {
    id: crypto.randomUUID(),
    inventory_item_id: item.id,
    movement_type: "in",
    quantity: payload.quantity,
    reference_type: "receiving",
    reference_id: null,
    batch_code: null,
    notes: payload.notes ?? payload.reference ?? null,
    recorded_by: user.id,
    created_at: timestamp,
  };
  db.stock_movements.push(movement);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "inventory.received_supply",
    table_name: "inventory_items",
    target_id: item.id,
    details: {
      quantity: payload.quantity,
      reference: payload.reference ?? null,
    },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok({
    item: toInventoryItemWithRelations(db, item),
    movement: toStockMovementWithRelations(db, movement),
  } satisfies ReceiveSupplyResponse);
}

function handleReceivingQueue(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin"].includes(user.role)) {
    return fail(
      403,
      "FORBIDDEN",
      "Only inventory managers and admins can view the receiving queue.",
    );
  }
  const { page, pageSize } = parsePagination(request, 20);
  const search = queryValue(request, "search");
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  let inspections = db.qc_inspections.filter((inspection) => {
    if (inspection.result !== "passed" || inspection.received_into_stock) return false;
    const allForLog = db.qc_inspections.filter(
      (item) => item.work_log_id === inspection.work_log_id,
    );
    const latest = allForLog.sort((a, b) => b.inspected_at.localeCompare(a.inspected_at))[0];
    return latest?.id === inspection.id;
  });
  if (dateFrom)
    inspections = inspections.filter((item) => item.inspected_at.slice(0, 10) >= dateFrom);
  if (dateTo) inspections = inspections.filter((item) => item.inspected_at.slice(0, 10) <= dateTo);
  if (search) {
    const lower = search.toLowerCase();
    inspections = inspections.filter(
      (item) =>
        item.batch_code.toLowerCase().includes(lower) ||
        db.products_skus
          .find((sku) => sku.id === item.sku_id)
          ?.name.toLowerCase()
          .includes(lower),
    );
  }
  const items: ReceivingQueueItem[] = inspections
    .map((inspection) => {
      const sku = db.products_skus.find((item) => item.id === inspection.sku_id);
      const inspector = db.users.find((item) => item.id === inspection.inspector_id);
      return {
        qc_inspection_id: inspection.id,
        work_log_id: inspection.work_log_id,
        production_order_id: inspection.production_order_id,
        batch_code: inspection.batch_code,
        sku_id: inspection.sku_id,
        sku_name: sku?.name ?? "Unknown SKU",
        passed_units: inspection.passed_units,
        inspected_at: inspection.inspected_at,
        inspector_name: inspector?.full_name ?? "Unknown inspector",
      };
    })
    .sort((a, b) => b.inspected_at.localeCompare(a.inspected_at));
  return ok(paginate(items, page, pageSize) satisfies ReceivingQueueResponse);
}

function handleReceiveFinishedGoods(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "Only inventory managers and admins can receive finished goods.");
  }
  const parsed = receiveFinishedGoodsPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: ReceiveFinishedGoodsRequest = parsed.data;
  const inspection = db.qc_inspections.find((item) => item.id === payload.qc_inspection_id);
  if (!inspection) return fail(404, "NOT_FOUND", "QC inspection not found.");
  if (inspection.result !== "passed")
    return validationFail({
      qc_inspection_id: "Only passed inspections can be received.",
    });
  if (inspection.received_into_stock)
    return fail(409, "CONFLICT", "This batch has already been received into stock.");
  const quantity = payload.quantity_received ?? inspection.passed_units;
  if (quantity !== inspection.passed_units) {
    return validationFail({
      quantity_received: "Quantity received must equal passed units.",
    });
  }
  const sku = db.products_skus.find((item) => item.id === inspection.sku_id);
  if (!sku) return fail(404, "NOT_FOUND", "SKU not found.");
  let item = db.inventory_items.find(
    (inventoryItem) =>
      inventoryItem.sku_id === sku.id && inventoryItem.item_type === "finished_good",
  );
  if (!item) {
    item = {
      id: crypto.randomUUID(),
      item_type: "finished_good",
      sku_id: sku.id,
      name: sku.name,
      code: `FG-${sku.code}`,
      unit: sku.unit,
      quantity_on_hand: 0,
      reorder_level: 0,
      location: payload.location ?? "Finished Goods Store",
      updated_at: new Date().toISOString(),
    };
    db.inventory_items.push(item);
  }
  const timestamp = new Date().toISOString();
  item.quantity_on_hand += quantity;
  item.updated_at = timestamp;
  inspection.received_into_stock = true;
  const movement: StockMovement = {
    id: crypto.randomUUID(),
    inventory_item_id: item.id,
    movement_type: "in",
    quantity,
    reference_type: "receiving",
    reference_id: inspection.id,
    batch_code: inspection.batch_code,
    notes: payload.notes ?? null,
    recorded_by: user.id,
    created_at: timestamp,
  };
  db.stock_movements.push(movement);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "inventory.received_finished_goods",
    table_name: "inventory_items",
    target_id: item.id,
    details: {
      qc_inspection_id: inspection.id,
      quantity,
      batch_code: inspection.batch_code,
    },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(
    {
      item: toInventoryItemWithRelations(db, item),
      movement: toStockMovementWithRelations(db, movement),
    } satisfies ReceiveFinishedGoodsResponse,
    201,
  );
}

function handleStockMovements(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin", "plant_manager"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to stock movements.");
  }
  const { page, pageSize } = parsePagination(request, 20);
  const movementType = queryValue(request, "movement_type");
  const inventoryItemId = queryValue(request, "inventory_item_id");
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  const search = queryValue(request, "search");
  const sort = queryValue(request, "sort") ?? "created_at";
  const order = queryValue(request, "order") ?? "desc";
  let rows = db.stock_movements;
  if (movementType) rows = rows.filter((item) => item.movement_type === movementType);
  if (inventoryItemId) rows = rows.filter((item) => item.inventory_item_id === inventoryItemId);
  if (dateFrom) rows = rows.filter((item) => item.created_at.slice(0, 10) >= dateFrom);
  if (dateTo) rows = rows.filter((item) => item.created_at.slice(0, 10) <= dateTo);
  if (search) {
    const lower = search.toLowerCase();
    rows = rows.filter(
      (item) =>
        item.batch_code?.toLowerCase().includes(lower) ||
        item.notes?.toLowerCase().includes(lower) ||
        toStockMovementWithRelations(db, item).item_name.toLowerCase().includes(lower),
    );
  }
  rows = rows.slice().sort((a, b) => {
    const aVal =
      sort === "quantity" ? a.quantity : sort === "movement_type" ? a.movement_type : a.created_at;
    const bVal =
      sort === "quantity" ? b.quantity : sort === "movement_type" ? b.movement_type : b.created_at;
    const comparison =
      typeof aVal === "number" && typeof bVal === "number"
        ? aVal - bVal
        : String(aVal).localeCompare(String(bVal));
    return order === "asc" ? comparison : -comparison;
  });
  const items = rows.map((item) => toStockMovementWithRelations(db, item));
  return ok(paginate(items, page, pageSize));
}

function handleDispatchLogs(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin", "plant_manager"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "You do not have access to dispatch logs.");
  }
  const { page, pageSize } = parsePagination(request, 20);
  const dateFrom = queryValue(request, "date_from");
  const dateTo = queryValue(request, "date_to");
  const search = queryValue(request, "search");
  const sort = queryValue(request, "sort") ?? "dispatched_at";
  const order = queryValue(request, "order") ?? "desc";
  let rows = db.dispatch_logs;
  if (dateFrom) rows = rows.filter((item) => item.dispatched_at.slice(0, 10) >= dateFrom);
  if (dateTo) rows = rows.filter((item) => item.dispatched_at.slice(0, 10) <= dateTo);
  if (search) {
    const lower = search.toLowerCase();
    rows = rows.filter(
      (item) =>
        item.destination.toLowerCase().includes(lower) ||
        item.reference?.toLowerCase().includes(lower) ||
        item.notes?.toLowerCase().includes(lower) ||
        toDispatchLogWithRelations(db, item).item_name.toLowerCase().includes(lower),
    );
  }
  rows = rows.slice().sort((a, b) => {
    const aVal =
      sort === "quantity" ? a.quantity : sort === "destination" ? a.destination : a.dispatched_at;
    const bVal =
      sort === "quantity" ? b.quantity : sort === "destination" ? b.destination : b.dispatched_at;
    const comparison =
      typeof aVal === "number" && typeof bVal === "number"
        ? aVal - bVal
        : String(aVal).localeCompare(String(bVal));
    return order === "asc" ? comparison : -comparison;
  });
  const items = rows.map((item) => toDispatchLogWithRelations(db, item));
  return ok(paginate(items, page, pageSize));
}

function handleCreateDispatchLog(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin"].includes(user.role)) {
    return fail(403, "FORBIDDEN", "Only inventory managers and admins can create dispatch logs.");
  }
  const parsed = createDispatchLogPayloadSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const payload: CreateDispatchLogRequest = parsed.data;
  const item = db.inventory_items.find(
    (inventoryItem) => inventoryItem.id === payload.inventory_item_id,
  );
  if (!item) return fail(404, "NOT_FOUND", "Inventory item not found.");
  if (item.item_type !== "finished_good")
    return validationFail({
      inventory_item_id: "Only finished goods can be dispatched.",
    });
  if (item.quantity_on_hand < payload.quantity) {
    return fail(
      409,
      "INSUFFICIENT_STOCK",
      `Insufficient stock. Available: ${item.quantity_on_hand}, requested: ${payload.quantity}`,
    );
  }
  const timestamp = new Date().toISOString();
  item.quantity_on_hand -= payload.quantity;
  item.updated_at = timestamp;
  const dispatch: DispatchLog = {
    id: crypto.randomUUID(),
    inventory_item_id: item.id,
    sku_id: item.sku_id,
    quantity: payload.quantity,
    destination: payload.destination,
    reference: payload.reference ?? null,
    notes: payload.notes ?? null,
    dispatched_at: payload.dispatched_at ?? timestamp,
    recorded_by: user.id,
    created_at: timestamp,
  };
  db.dispatch_logs.push(dispatch);
  const movement: StockMovement = {
    id: crypto.randomUUID(),
    inventory_item_id: item.id,
    movement_type: "out",
    quantity: payload.quantity,
    reference_type: "dispatch",
    reference_id: dispatch.id,
    batch_code: null,
    notes: payload.notes ?? null,
    recorded_by: user.id,
    created_at: timestamp,
  };
  db.stock_movements.push(movement);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "dispatch.recorded",
    table_name: "dispatch_logs",
    target_id: dispatch.id,
    details: {
      inventory_item_id: item.id,
      quantity: payload.quantity,
      destination: payload.destination,
    },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(toDispatchLogWithRelations(db, dispatch), 201);
}

function handleApproveMaterialRequest(
  context: FeatureRequestContext,
  id: string,
): MockHandlerResponse {
  const { db, user } = context;
  if (!["inventory_manager", "admin"].includes(user.role)) {
    return fail(
      403,
      "FORBIDDEN",
      "Only inventory managers and admins can approve material requests.",
    );
  }
  const request = db.material_requests.find((item) => item.id === id);
  if (!request) return fail(404, "NOT_FOUND", "Material request not found.");
  if (request.status !== "requested")
    return fail(409, "CONFLICT", "This request has already been processed.");
  const timestamp = new Date().toISOString();
  request.status = "approved";
  request.decided_by = user.id;
  request.updated_at = timestamp;
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "material_request.approved",
    table_name: "material_requests",
    target_id: request.id,
    details: { quantity_requested: request.quantity_requested },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(mapMaterialRequest(db, request));
}

function handleRejectMaterialRequest(
  context: FeatureRequestContext,
  id: string,
): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin"].includes(user.role)) {
    return fail(
      403,
      "FORBIDDEN",
      "Only inventory managers and admins can reject material requests.",
    );
  }
  const parsed = materialRequestRejectSchema.safeParse(request.body);
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const materialRequest = db.material_requests.find((item) => item.id === id);
  if (!materialRequest) return fail(404, "NOT_FOUND", "Material request not found.");
  if (materialRequest.status === "issued" || materialRequest.status === "rejected") {
    return fail(409, "CONFLICT", "This request cannot be rejected.");
  }
  const timestamp = new Date().toISOString();
  materialRequest.status = "rejected";
  materialRequest.rejection_reason = parsed.data.reason;
  materialRequest.decided_by = user.id;
  materialRequest.updated_at = timestamp;
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "material_request.rejected",
    table_name: "material_requests",
    target_id: materialRequest.id,
    details: { reason: parsed.data.reason },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(mapMaterialRequest(db, materialRequest));
}

function handleIssueMaterialRequest(
  context: FeatureRequestContext,
  id: string,
): MockHandlerResponse {
  const { request, db, user } = context;
  if (!["inventory_manager", "admin"].includes(user.role)) {
    return fail(
      403,
      "FORBIDDEN",
      "Only inventory managers and admins can issue material requests.",
    );
  }
  const parsed = materialRequestIssueSchema.safeParse(request.body ?? {});
  if (!parsed.success) return validationFail(zonedFieldErrors(parsed.error.issues));
  const materialRequest = db.material_requests.find((item) => item.id === id);
  if (!materialRequest) return fail(404, "NOT_FOUND", "Material request not found.");
  if (materialRequest.status !== "approved")
    return fail(409, "CONFLICT", "Only approved requests can be issued.");
  const item = db.inventory_items.find(
    (inventoryItem) => inventoryItem.id === materialRequest.inventory_item_id,
  );
  if (!item) return fail(404, "NOT_FOUND", "Inventory item not found.");
  const quantityToIssue =
    parsed.data.quantity_issued !== undefined
      ? Number(parsed.data.quantity_issued)
      : materialRequest.quantity_requested;
  if (quantityToIssue > materialRequest.quantity_requested) {
    return validationFail({
      quantity_issued: "Quantity issued cannot exceed requested quantity.",
    });
  }
  if (item.quantity_on_hand < quantityToIssue) {
    return fail(
      409,
      "INSUFFICIENT_STOCK",
      `Insufficient stock for ${item.name}. Available: ${item.quantity_on_hand}, requested: ${quantityToIssue}`,
    );
  }
  const timestamp = new Date().toISOString();
  item.quantity_on_hand -= quantityToIssue;
  item.updated_at = timestamp;
  materialRequest.status = "issued";
  materialRequest.quantity_issued = quantityToIssue;
  materialRequest.decided_by = user.id;
  materialRequest.updated_at = timestamp;
  const movement: StockMovement = {
    id: crypto.randomUUID(),
    inventory_item_id: item.id,
    movement_type: "out",
    quantity: quantityToIssue,
    reference_type: "material_request",
    reference_id: materialRequest.id,
    batch_code: null,
    notes: null,
    recorded_by: user.id,
    created_at: timestamp,
  };
  db.stock_movements.push(movement);
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "material_request.issued",
    table_name: "material_requests",
    target_id: materialRequest.id,
    details: { quantity_issued: quantityToIssue },
    created_at: timestamp,
  });
  saveMockDatabase(db);
  return ok(mapMaterialRequest(db, materialRequest));
}

export function toInventoryItemWithRelations(
  db: MockDatabase,
  item: InventoryItem,
): InventoryItemWithRelations {
  const sku = item.sku_id ? db.products_skus.find((s) => s.id === item.sku_id) : undefined;
  return {
    ...item,
    sku_name: sku?.name ?? null,
    sku_code: sku?.code ?? null,
  };
}

function toDispatchLogWithRelations(db: MockDatabase, log: DispatchLog): DispatchLogWithRelations {
  const item = db.inventory_items.find((i) => i.id === log.inventory_item_id);
  const recorder = db.users.find((u) => u.id === log.recorded_by);
  const sku = log.sku_id ? db.products_skus.find((s) => s.id === log.sku_id) : undefined;
  return {
    ...log,
    item_name: item?.name ?? "Unknown item",
    item_code: item?.code ?? "—",
    sku_name: sku?.name ?? null,
    recorder_name: recorder?.full_name ?? "Unknown user",
  };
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
      (item) => item.role === "worker" && user.line_id !== null && item.line_id === user.line_id,
    );
  } else if (user.role === "plant_manager") {
    users = users.filter((item) => item.is_active);
  }

  if (search) {
    users = users.filter(
      (item) =>
        includesInsensitive(item.full_name, search) || includesInsensitive(item.email, search),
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

  const sortOptions = ["full_name", "email", "role", "created_at", "last_login_at", "is_active"];
  const sortKey = sortOptions.includes(sort) ? sort : "full_name";
  const direction = order === "asc" ? 1 : -1;
  users.sort((a, b) => {
    const comparison = String(a[sortKey as keyof User]).localeCompare(
      String(b[sortKey as keyof User]),
    );
    return comparison !== 0 ? comparison * direction : a.id.localeCompare(b.id);
  });

  const items = users.map((item) => toUserWithRelations(db, item));
  return ok(paginate(items, page, pageSize));
}

function handleUpdateUserAssignment(
  context: FeatureRequestContext,
  userId: string,
): MockHandlerResponse {
  const { request, db, user } = context;
  if (user.role !== "dept_head" && user.role !== "admin") {
    return fail(403, "FORBIDDEN", "Only department heads and admins can update assignments.");
  }
  const targetUser = db.users.find((item) => item.id === userId);
  if (!targetUser) {
    return fail(404, "NOT_FOUND", "User not found.");
  }
  if (user.role === "dept_head" && targetUser.department_id !== user.department_id) {
    return fail(403, "FORBIDDEN", "You can only update users in your department.");
  }
  if (targetUser.role !== "worker") {
    return fail(409, "CONFLICT", "Only workers can be reassigned.");
  }

  const body = request.body as { line_id?: string | null; shift?: string | null };
  const lineId = body.line_id;
  const shift = body.shift;

  if (lineId !== undefined) {
    if (lineId !== null) {
      const line = db.production_lines.find((item) => item.id === lineId);
      if (!line || !line.is_active) {
        return validationFail({ line_id: "Choose an active production line." });
      }
      if (user.role === "dept_head" && line.department_id !== user.department_id) {
        return fail(403, "FORBIDDEN", "You can only assign workers to lines in your department.");
      }
      // Block reassignment while the worker has an open assignment on another line.
      const conflicting = db.production_assignments.some((assignment) => {
        if (assignment.worker_id !== targetUser.id || assignment.status !== "assigned") {
          return false;
        }
        const order = db.production_orders.find((o) => o.id === assignment.production_order_id);
        return order?.line_id !== lineId;
      });
      if (conflicting) {
        return fail(
          409,
          "CONFLICT",
          "This worker has an open assignment on another line. Complete or cancel it first.",
        );
      }
      targetUser.line_id = lineId;
    } else {
      const hasOpenAssignment = db.production_assignments.some(
        (assignment) => assignment.worker_id === targetUser.id && assignment.status === "assigned",
      );
      if (hasOpenAssignment) {
        return fail(
          409,
          "CONFLICT",
          "This worker has an open assignment. Complete or cancel it before unassigning.",
        );
      }
      targetUser.line_id = null;
    }
  }

  if (shift !== undefined) {
    if (shift !== null && !["morning", "evening", "night"].includes(shift)) {
      return validationFail({ shift: "Choose a valid shift." });
    }
    targetUser.shift = shift as Shift | null;
  }

  targetUser.updated_at = new Date().toISOString();
  db.audit_logs.push({
    id: crypto.randomUUID(),
    actor_id: user.id,
    actor_name: user.full_name,
    actor_role: user.role,
    action: "user.assignment_updated",
    table_name: "users",
    target_id: targetUser.id,
    details: { line_id: targetUser.line_id, shift: targetUser.shift },
    created_at: new Date().toISOString(),
  });
  saveMockDatabase(db);
  return ok(toUserWithRelations(db, targetUser));
}

function handleDepartments(context: FeatureRequestContext): MockHandlerResponse {
  const includeInactive = queryValue(context.request, "include_inactive") === "true";
  const items = context.db.departments
    .filter((department) => includeInactive || department.is_active !== false)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((department) => toDepartmentWithRelations(context.db, department));
  return ok({ items });
}

function eachDateOnly(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to && dates.length < 400) {
    dates.push(cursor);
    cursor = addDaysDateOnly(cursor, 1);
  }
  return dates;
}

export function departmentDailySeries(
  db: MockDatabase,
  departmentId: string,
  lineId: string | undefined,
  dateFrom: string,
  dateTo: string,
): Array<{ date: string; target: number; actual: number }> {
  const orders = db.production_orders.filter(
    (order) =>
      order.department_id === departmentId &&
      order.status !== "cancelled" &&
      (!lineId || order.line_id === lineId),
  );
  // Target: each active order's target_quantity is spread evenly across the
  // window between its creation date and due date (min one day). This is the
  // documented mock approximation of a daily plan.
  const shares = orders.map((order) => {
    const start = order.created_at.slice(0, 10);
    const end = order.due_date > start ? order.due_date : start;
    const windowDays = Math.max(
      1,
      Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) +
        1,
    );
    return { order, start, end, share: order.target_quantity / windowDays };
  });
  const actualByDate = new Map<string, number>();
  for (const log of db.work_and_output_logs) {
    if (log.status !== "approved") continue;
    const order = db.production_orders.find((item) => item.id === log.production_order_id);
    if (!order || order.department_id !== departmentId) continue;
    if (lineId && order.line_id !== lineId) continue;
    actualByDate.set(log.work_date, (actualByDate.get(log.work_date) ?? 0) + log.units_completed);
  }
  return eachDateOnly(dateFrom, dateTo).map((date) => ({
    date,
    target: shares
      .filter((share) => share.start <= date && date <= share.end)
      .reduce((sum, share) => sum + share.share, 0),
    actual: actualByDate.get(date) ?? 0,
  }));
}

function handleDepartmentOverview(
  context: FeatureRequestContext,
  departmentId: string,
): MockHandlerResponse {
  const { db, user } = context;
  if (user.role !== "dept_head" && user.role !== "admin") {
    return fail(403, "FORBIDDEN", "Only department heads and admins can view department overview.");
  }
  const department = db.departments.find((item) => item.id === departmentId);
  if (!department) {
    return fail(404, "NOT_FOUND", "Department not found.");
  }
  if (user.role === "dept_head" && department.id !== user.department_id) {
    return fail(403, "FORBIDDEN", "You can only view your own department overview.");
  }

  const today = todayDateOnly();
  const dateParam = queryValue(context.request, "date");
  const dateFromParam = queryValue(context.request, "date_from");
  const dateToParam = queryValue(context.request, "date_to");
  const lineId = queryValue(context.request, "line_id");
  const dateFrom = dateFromParam ?? (dateParam ? dateParam : addDaysDateOnly(today, -6));
  const dateTo = dateToParam ?? dateParam ?? today;
  if (!isValidDateOnly(dateFrom) || !isValidDateOnly(dateTo) || dateFrom > dateTo) {
    return validationFail({
      date_from: "Choose a valid start date on or before the end date.",
    });
  }

  const daily = departmentDailySeries(db, department.id, lineId, dateFrom, dateTo);
  const target = daily.reduce((sum, point) => sum + point.target, 0);
  const actual = daily.reduce((sum, point) => sum + point.actual, 0);

  // QC pass rate: latest inspection per work log only, within the range.
  const inspections = getLatestInspections(db).filter((inspection) => {
    if (inspection.inspected_at.slice(0, 10) < dateFrom) return false;
    if (inspection.inspected_at.slice(0, 10) > dateTo) return false;
    const order = db.production_orders.find((o) => o.id === inspection.production_order_id);
    if (!order || order.department_id !== department.id) return false;
    if (lineId && order.line_id !== lineId) return false;
    return true;
  });
  const totalInspected = inspections.reduce((sum, i) => sum + i.submitted_units, 0);
  const totalPassed = inspections.reduce((sum, i) => sum + i.passed_units, 0);
  const qcPassRate = totalInspected > 0 ? totalPassed / totalInspected : null;

  // Attendance: active workers (role = worker) in this department only.
  const attendanceDate = dateParam ?? today;
  const workers = db.users.filter(
    (u) => u.department_id === department.id && u.role === "worker" && u.is_active,
  );
  const present = workers.filter((u) =>
    isAttendedStatus(attendanceStatusFor(db, u.id, attendanceDate)),
  ).length;
  const total = workers.length;

  const efficiencyPercent = target > 0 ? Math.round((actual / target) * 100) : 0;

  const openEscalations = db.line_issues.filter((issue) => {
    if (issue.status !== "open" || !issue.escalated) return false;
    const line = db.production_lines.find((item) => item.id === issue.line_id);
    return line?.department_id === department.id;
  }).length;

  // Material usage: issued requests created within the range.
  const materialRequests = db.material_requests.filter((request) => {
    const order = db.production_orders.find((o) => o.id === request.production_order_id);
    if (!order || order.department_id !== department.id || request.status !== "issued") {
      return false;
    }
    if (lineId && order.line_id !== lineId) return false;
    const created = request.created_at.slice(0, 10);
    return created >= dateFrom && created <= dateTo;
  });
  const materialUsageMap = new Map<string, { quantity: number; unit: string }>();
  for (const request of materialRequests) {
    const item = db.inventory_items.find((i) => i.id === request.inventory_item_id);
    if (!item) continue;
    const existing = materialUsageMap.get(item.name) ?? { quantity: 0, unit: item.unit };
    existing.quantity += request.quantity_issued;
    materialUsageMap.set(item.name, existing);
  }
  const materialUsage = Array.from(materialUsageMap.entries()).map(([item_name, data]) => ({
    item_name,
    quantity_used: data.quantity,
    unit: data.unit,
  }));

  const response: DepartmentOverviewResponse = {
    department: toDepartmentWithRelations(db, department),
    target_vs_actual: { target, actual },
    daily,
    qc_pass_rate: qcPassRate,
    attendance_summary: { present, total },
    efficiency_percent: efficiencyPercent,
    open_escalations: openEscalations,
    material_usage: materialUsage,
  };
  return ok(response);
}

function handleDepartmentPeople(
  context: FeatureRequestContext,
  departmentId: string,
): MockHandlerResponse {
  const { db, user } = context;
  if (user.role !== "dept_head" && user.role !== "admin") {
    return fail(403, "FORBIDDEN", "Only department heads and admins can view department people.");
  }
  const department = db.departments.find((item) => item.id === departmentId);
  if (!department) {
    return fail(404, "NOT_FOUND", "Department not found.");
  }
  if (user.role === "dept_head" && department.id !== user.department_id) {
    return fail(403, "FORBIDDEN", "You can only view your own department people.");
  }

  const date = queryValue(context.request, "date") ?? todayDateOnly();
  const shift = queryValue(context.request, "shift");

  let users = db.users.filter(
    (u) => u.department_id === department.id && u.is_active && u.role !== "supervisor",
  );
  if (shift) users = users.filter((u) => u.shift === shift);

  const items = users
    .map((u) => {
      const line = u.line_id ? db.production_lines.find((l) => l.id === u.line_id) : undefined;
      const attendance = db.attendance_records.find(
        (record) => record.user_id === u.id && record.work_date === date,
      );
      return {
        user: toUserWithRelations(db, u),
        line: line ? toLineWithRelations(db, line) : null,
        attendance_status: attendanceStatusFor(db, u.id, date),
        clock_in: attendance?.clock_in ?? null,
        clock_out: attendance?.clock_out ?? null,
      };
    })
    .sort((a, b) => a.user.full_name.localeCompare(b.user.full_name));

  const response: DepartmentPeopleResponse = { items };
  return ok(response);
}

function handleProductionLines(context: FeatureRequestContext): MockHandlerResponse {
  const { request, db, user } = context;
  const departmentId = queryValue(request, "department_id");
  const includeInactive = queryValue(request, "include_inactive") === "true";
  let lines = [...db.production_lines];
  if (!includeInactive) {
    lines = lines.filter((line) => line.is_active);
  }
  // dept_head and supervisor only see lines in their own department; admin and
  // plant_manager see all lines. Other roles see all lines (read-only config).
  if (user.role === "dept_head" || user.role === "supervisor") {
    lines = lines.filter((line) => line.department_id === user.department_id);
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
      (sku) => includesInsensitive(sku.name, search) || includesInsensitive(sku.code, search),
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

export function handleFeatureRequest(context: FeatureRequestContext): MockHandlerResponse {
  const { request } = context;
  const method = request.method.toUpperCase();
  const path = request.path;

  if (method === "GET" && isAnalyticsRoute(path)) {
    if (path === "/analytics/factory-overview") return handleAnalyticsFactoryOverview(context);
    if (path === "/analytics/target-vs-actual") return handleAnalyticsTargetVsActual(context);
    if (path === "/analytics/defect-trend") return handleAnalyticsDefectTrend(context);
    return handleReportsFactory(context);
  }

  if (method === "GET" && path === "/departments") {
    return handleDepartments(context);
  }
  const departmentMatch = path.match(/^\/departments\/([^/]+)\/(overview|people)$/);
  if (method === "GET" && departmentMatch) {
    const departmentId = decodePathSegment(departmentMatch[1]);
    return departmentMatch[2] === "overview"
      ? handleDepartmentOverview(context, departmentId)
      : handleDepartmentPeople(context, departmentId);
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
  const userAssignmentMatch = path.match(/^\/users\/([^/]+)\/assignment$/);
  if (method === "PATCH" && userAssignmentMatch) {
    return handleUpdateUserAssignment(context, decodePathSegment(userAssignmentMatch[1]));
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
    return handleUpdateOrderStatus(context, decodePathSegment(statusMatch[1]));
  }

  const nestedMatch = path.match(
    /^\/production-orders\/([^/]+)\/(work-logs|material-requests|qc-inspections|stock-movements)$/,
  );
  if (method === "GET" && nestedMatch) {
    return handleNestedList(
      context,
      decodePathSegment(nestedMatch[1]),
      nestedMatch[2] as "work-logs" | "material-requests" | "qc-inspections" | "stock-movements",
    );
  }

  const lineMatch = path.match(/^\/lines\/([^/]+)\/(summary|team)$/);
  if (method === "GET" && lineMatch) {
    const lineId = decodePathSegment(lineMatch[1]);
    return lineMatch[2] === "summary"
      ? handleLineSummary(context, lineId)
      : handleLineTeam(context, lineId);
  }

  if (method === "GET" && path === "/assignments") return handleAssignments(context);
  if (method === "POST" && path === "/assignments") return handleCreateAssignment(context);
  if (method === "GET" && path === "/work-logs") return handleWorkLogs(context);
  const approveMatch = path.match(/^\/work-logs\/([^/]+)\/approve$/);
  if (method === "POST" && approveMatch)
    return handleReviewWorkLog(context, decodePathSegment(approveMatch[1]), true);
  const rejectMatch = path.match(/^\/work-logs\/([^/]+)\/reject$/);
  if (method === "POST" && rejectMatch)
    return handleReviewWorkLog(context, decodePathSegment(rejectMatch[1]), false);
  if (method === "GET" && path === "/material-requests") return handleMaterialRequests(context);
  if (method === "POST" && path === "/material-requests")
    return handleCreateMaterialRequest(context);
  if (method === "GET" && path === "/line-issues") return handleLineIssues(context);
  if (method === "POST" && path === "/line-issues") return handleCreateLineIssue(context);
  const resolveMatch = path.match(/^\/line-issues\/([^/]+)\/resolve$/);
  if (method === "POST" && resolveMatch)
    return handleResolveLineIssue(context, decodePathSegment(resolveMatch[1]));
  const escalateMatch = path.match(/^\/line-issues\/([^/]+)\/escalate$/);
  if (method === "POST" && escalateMatch)
    return handleEscalateLineIssue(context, decodePathSegment(escalateMatch[1]));

  const detailMatch = path.match(/^\/production-orders\/([^/]+)$/);
  if (method === "GET" && detailMatch) {
    return handleOrderDetail(context, decodePathSegment(detailMatch[1]));
  }

  if (method === "GET" && path === "/worker/shift") return handleWorkerShift(context);
  if (method === "GET" && path === "/worker/tasks") return handleWorkerTasks(context);
  const completeTaskMatch = path.match(/^\/worker\/tasks\/([^/]+)\/complete$/);
  if (method === "PATCH" && completeTaskMatch)
    return handleCompleteTask(context, decodePathSegment(completeTaskMatch[1]));
  if (method === "GET" && path === "/worker/submissions") return handleWorkerSubmissions(context);
  if (method === "POST" && path === "/work-logs") return handleCreateWorkLog(context);
  if (method === "POST" && path === "/attendance/clock-in") return handleClockIn(context);
  if (method === "POST" && path === "/attendance/clock-out") return handleClockOut(context);
  if (method === "GET" && path === "/attendance/me") return handleMyAttendance(context);
  if (method === "POST" && path === "/attendance/me/manual") return handleManualAttendance(context);

  if (method === "GET" && path === "/qc/summary") return handleQcSummary(context);
  if (method === "GET" && path === "/qc/queue") return handleQcQueue(context);
  const qcQueueMatch = path.match(/^\/qc\/queue\/([^/]+)$/);
  if (method === "GET" && qcQueueMatch)
    return handleQcQueueDetail(context, decodePathSegment(qcQueueMatch[1]));
  if (method === "POST" && path === "/qc/inspections") return handleCreateQcInspection(context);
  if (method === "GET" && path === "/qc/inspections") return handleQcInspections(context);
  if (method === "GET" && path === "/qc/defect-trend") return handleQcDefectTrend(context);
  if (method === "GET" && path === "/qc/top-defects") return handleQcTopDefects(context);

  if (method === "GET" && path === "/inventory/summary") return handleInventorySummary(context);
  if (method === "GET" && path === "/inventory/items") return handleInventoryItems(context);
  const receiveSupplyMatch = path.match(/^\/inventory\/items\/([^/]+)\/receive$/);
  if (method === "POST" && receiveSupplyMatch)
    return handleReceiveSupply(context, decodePathSegment(receiveSupplyMatch[1]));
  if (method === "GET" && path === "/inventory/receiving-queue")
    return handleReceivingQueue(context);
  if (method === "POST" && path === "/inventory/receiving")
    return handleReceiveFinishedGoods(context);
  if (method === "GET" && path === "/stock-movements") return handleStockMovements(context);
  if (method === "GET" && path === "/dispatch-logs") return handleDispatchLogs(context);
  if (method === "POST" && path === "/dispatch-logs") return handleCreateDispatchLog(context);
  const approveMaterialRequestMatch = path.match(/^\/material-requests\/([^/]+)\/approve$/);
  if (method === "POST" && approveMaterialRequestMatch)
    return handleApproveMaterialRequest(context, decodePathSegment(approveMaterialRequestMatch[1]));
  const rejectMaterialRequestMatch = path.match(/^\/material-requests\/([^/]+)\/reject$/);
  if (method === "POST" && rejectMaterialRequestMatch)
    return handleRejectMaterialRequest(context, decodePathSegment(rejectMaterialRequestMatch[1]));
  const issueMaterialRequestMatch = path.match(/^\/material-requests\/([^/]+)\/issue$/);
  if (method === "POST" && issueMaterialRequestMatch)
    return handleIssueMaterialRequest(context, decodePathSegment(issueMaterialRequestMatch[1]));

  return fail(404, "NOT_FOUND", "This mock endpoint does not exist.");
}
