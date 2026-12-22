import type {
  RoleKey,
  Shift,
  LineIssueType,
  IssueSeverity,
  WorkLogWithRelations,
  UserWithRelations,
  AssignmentStatus,
  WorkLogStatus,
  QcResult,
  DefectReason,
  QcInspectionWithRelations,
  InventoryItemWithRelations,
  StockMovementWithRelations,
} from "@/types/domain";

export interface SessionUser extends UserWithRelations {
  home_route: string;
}

export interface AuthSessionResponse {
  user: SessionUser;
  csrf_token: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: SessionUser;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface CreateOrderRequest {
  sku_id: string;
  department_id: string;
  line_id: string;
  supervisor_id: string;
  target_quantity: number;
  due_date: string;
}

export interface BatchPreviewResponse {
  batch_code: string;
}

export interface UpdateOrderStatusRequest {
  action: "complete" | "cancel";
  reason?: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface ListQuery {
  page?: number;
  page_size?: number;
  sort?: string;
  order?: "asc" | "desc";
  search?: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    field_errors?: Record<string, string>;
  };
}

export interface ApiErrorInfo {
  code: string;
  message: string;
  field_errors?: Record<string, string>;
}

export type RoleCounts = Record<RoleKey, number>;

export interface LineSummaryResponse {
  workers_on_shift: number;
  orders_in_progress: number;
  pending_reviews: number;
  open_issues: number;
  target_vs_actual: { target: number; actual: number };
  review_queue_preview: WorkLogWithRelations[];
}

export interface LineTeamResponse {
  items: Array<{
    user_id: string;
    full_name: string;
    role: RoleKey;
    shift: Shift | null;
    line_id: string | null;
    line_name: string | null;
    attendance_status: "present" | "clocked_in" | "absent" | "leave";
    clock_in: string | null;
    clock_out: string | null;
  }>;
}

export interface CreateAssignmentRequest {
  production_order_id: string;
  worker_id: string;
  unit_target: number;
  notes?: string;
}

export interface ReviewWorkLogRequest {
  reason?: string;
}

export interface CreateMaterialRequestRequest {
  production_order_id: string;
  inventory_item_id: string;
  quantity_requested: number;
  notes?: string;
}

export interface CreateLineIssueRequest {
  production_order_id?: string | null;
  line_id?: string | null;
  issue_type: LineIssueType;
  severity: IssueSeverity;
  title?: string | null;
  notes: string;
}

export interface ResolveLineIssueRequest {
  resolution_note: string;
}

export interface EscalateLineIssueRequest {
  note?: string;
}

export interface WorkerShiftResponse {
  work_date: string;
  shift: Shift | null;
  clocked_in: boolean;
  clock_in: string | null;
  clock_out: string | null;
  elapsed_minutes: number;
  line_name: string | null;
}

export interface WorkerTaskQuery extends Record<string, string | number | boolean | undefined> {
  page?: number;
  page_size?: number;
  status?: AssignmentStatus;
}

export interface WorkerSubmissionQuery extends Record<
  string,
  string | number | boolean | undefined
> {
  page?: number;
  page_size?: number;
  status?: WorkLogStatus;
  date_from?: string;
  date_to?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export interface CreateWorkLogRequest {
  production_order_id: string;
  sku_id: string;
  batch_code: string;
  units_completed: number;
  hours_worked: number;
  work_date?: string;
  notes?: string;
}

export interface ClockOutRequest {
  break_minutes?: number;
}

export interface ManualAttendanceRequest {
  work_date: string;
  clock_in: string;
  clock_out: string;
  break_minutes: number;
  notes?: string;
}

export interface AttendanceListQuery extends Record<string, string | number | boolean | undefined> {
  page?: number;
  page_size?: number;
  date_from?: string;
  date_to?: string;
  sort?: string;
  order?: "asc" | "desc";
  include_summary?: boolean;
}

export interface AttendanceListResponse extends Paginated<
  import("@/types/domain").AttendanceRecord
> {
  summary?: { total_hours: number; total_break_minutes: number };
}

export interface QcSummaryResponse {
  awaiting_inspection: number;
  pass_rate_today: number | null;
  defects_today: number;
  inspected_today: number;
}

export interface QcQueueItem {
  work_log_id: string;
  production_order_id: string;
  batch_code: string;
  sku_id: string;
  sku_name: string;
  worker_name: string;
  line_name: string;
  approved_units: number;
  approved_at: string;
  target_quantity: number;
  is_reinspection: boolean;
}

export type QcQueueResponse = Paginated<QcQueueItem>;

export interface QcQueueDetailResponse {
  work_log: WorkLogWithRelations;
  order: import("@/types/domain").ProductionOrderWithRelations;
  sku: import("@/types/domain").ProductSkuWithRelations;
  already_inspected: boolean;
  inspection?: QcInspectionWithRelations;
  is_reinspection: boolean;
}

export interface CreateQcInspectionRequest {
  work_log_id: string;
  passed_units: number;
  defective_units: number;
  defect_reason?: DefectReason;
  defect_notes?: string;
  result: QcResult;
  confirm?: boolean;
}

export interface QcInspectionListQuery extends Record<
  string,
  string | number | boolean | undefined
> {
  page?: number;
  page_size?: number;
  date_from?: string;
  date_to?: string;
  batch?: string;
  inspector_id?: string;
  result?: QcResult;
  sort?: string;
  order?: "asc" | "desc";
}

export interface QcDefectTrendResponse {
  items: Array<{
    date: string;
    defective_units: number;
    inspected_units: number;
    defect_rate: number;
  }>;
}

export interface QcTopDefectsResponse {
  items: Array<{
    defect_reason: string;
    defective_units: number;
    inspection_count: number;
  }>;
}

export interface InventorySummaryResponse {
  low_stock_items: number;
  pending_material_requests: number;
  finished_goods_received_today: number;
  dispatches_today: number;
}

export interface InventoryItemListQuery extends Record<
  string,
  string | number | boolean | undefined
> {
  page?: number;
  page_size?: number;
  item_type?: "raw_material" | "finished_good";
  search?: string;
  sku_id?: string;
  low_stock?: boolean;
  sort?: string;
  order?: "asc" | "desc";
}

export interface ReceiveSupplyRequest {
  quantity: number;
  reference?: string;
  notes?: string;
}

export interface ReceiveSupplyResponse {
  item: InventoryItemWithRelations;
  movement: StockMovementWithRelations;
}

export interface ReceivingQueueItem {
  qc_inspection_id: string;
  work_log_id: string;
  production_order_id: string;
  batch_code: string;
  sku_id: string;
  sku_name: string;
  passed_units: number;
  inspected_at: string;
  inspector_name: string;
}

export type ReceivingQueueResponse = Paginated<ReceivingQueueItem>;

export interface ReceiveFinishedGoodsRequest {
  qc_inspection_id: string;
  quantity_received?: number;
  location?: string;
  notes?: string;
}

export interface ReceiveFinishedGoodsResponse {
  item: InventoryItemWithRelations;
  movement: StockMovementWithRelations;
}

export interface StockMovementListQuery extends Record<
  string,
  string | number | boolean | undefined
> {
  page?: number;
  page_size?: number;
  movement_type?: "in" | "out";
  inventory_item_id?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export interface DispatchLogListQuery extends Record<
  string,
  string | number | boolean | undefined
> {
  page?: number;
  page_size?: number;
  date_from?: string;
  date_to?: string;
  search?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export interface CreateDispatchLogRequest {
  inventory_item_id: string;
  quantity: number;
  destination: string;
  reference?: string;
  notes?: string;
  dispatched_at?: string;
}

export interface MaterialRequestActionRequest {
  reason?: string;
  quantity_issued?: number;
}
