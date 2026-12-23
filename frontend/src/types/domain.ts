export type RoleKey =
  | "worker"
  | "supervisor"
  | "qc_inspector"
  | "inventory_manager"
  | "dept_head"
  | "plant_manager"
  | "admin";

export type Shift = "morning" | "evening" | "night";

export type Unit = "pcs" | "kg" | "m" | "box" | "litre";

export type ShiftPattern = "single" | "double" | "triple";

export type OrderStatus = "pending" | "in_progress" | "completed" | "cancelled";

export type WorkLogStatus = "submitted" | "approved" | "rejected";

export type QcResult = "passed" | "hold_for_rework" | "rejected";

export type DefectReason =
  "dimensional" | "surface_finish" | "assembly" | "material" | "packaging" | "other";

export type InventoryItemType = "raw_material" | "finished_good";

export type StockMovementType = "in" | "out";

export type StockReferenceType = "material_request" | "receiving" | "dispatch" | "adjustment";

export type MaterialRequestStatus = "requested" | "approved" | "issued" | "rejected";

export type LineIssueType = "downtime" | "material_shortage";

export type IssueSeverity = "low" | "medium" | "high" | "critical";

export type LineIssueStatus = "open" | "resolved";

export type AssignmentStatus = "assigned" | "done" | "cancelled";

export type AttendanceSource = "clock" | "manual";

export interface Department {
  id: string;
  name: string;
  code: string;
  head_user_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: RoleKey;
  department_id: string | null;
  line_id: string | null;
  supervisor_id: string | null;
  shift: Shift | null;
  is_active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductionLine {
  id: string;
  department_id: string;
  name: string;
  code: string;
  shift_pattern: ShiftPattern;
  supervisor_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductSku {
  id: string;
  code: string;
  name: string;
  unit: Unit;
  department_id: string;
  default_daily_target: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryItem {
  id: string;
  item_type: InventoryItemType;
  sku_id: string | null;
  name: string;
  code: string;
  unit: string;
  quantity_on_hand: number;
  reorder_level: number;
  location: string | null;
  updated_at: string;
}

export interface ProductionOrder {
  id: string;
  order_number: string;
  sku_id: string;
  department_id: string;
  line_id: string;
  supervisor_id: string;
  batch_code: string;
  target_quantity: number;
  due_date: string;
  status: OrderStatus;
  cancel_reason: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface WorkAndOutputLog {
  id: string;
  production_order_id: string;
  assignment_id: string | null;
  worker_id: string;
  line_id: string;
  sku_id: string;
  batch_code: string;
  work_date: string;
  hours_worked: number;
  target_quantity: number;
  units_completed: number;
  notes: string | null;
  status: WorkLogStatus;
  rejection_reason: string | null;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface QcInspection {
  id: string;
  work_log_id: string;
  production_order_id: string;
  batch_code: string;
  sku_id: string;
  submitted_units: number;
  passed_units: number;
  defective_units: number;
  defect_reason: DefectReason | null;
  defect_notes: string | null;
  result: QcResult;
  inspector_id: string;
  inspected_at: string;
  received_into_stock: boolean;
  created_at: string;
}

export interface StockMovement {
  id: string;
  inventory_item_id: string;
  movement_type: StockMovementType;
  quantity: number;
  reference_type: StockReferenceType;
  reference_id: string | null;
  batch_code: string | null;
  notes: string | null;
  recorded_by: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string;
  actor_name: string;
  actor_role: RoleKey;
  action: string;
  table_name: string;
  target_id: string;
  details: Record<string, unknown>;
  summary?: string;
  created_at: string;
}

export interface ProductionAssignment {
  id: string;
  production_order_id: string;
  worker_id: string;
  line_id: string;
  unit_target: number;
  status: AssignmentStatus;
  assigned_by: string;
  assigned_at: string;
  completed_at: string | null;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  work_date: string;
  clock_in: string;
  clock_out: string | null;
  break_minutes: number;
  source: AttendanceSource;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MaterialRequest {
  id: string;
  production_order_id: string;
  inventory_item_id: string;
  requested_by: string;
  line_id: string;
  quantity_requested: number;
  quantity_issued: number;
  status: MaterialRequestStatus;
  rejection_reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  decided_by: string | null;
}

export interface LineIssue {
  id: string;
  line_id: string;
  production_order_id: string | null;
  issue_type: LineIssueType;
  severity: IssueSeverity;
  title: string | null;
  notes: string;
  status: LineIssueStatus;
  escalated: boolean;
  escalation_note: string | null;
  escalated_at: string | null;
  resolution_note: string | null;
  reported_by: string;
  resolved_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface DispatchLog {
  id: string;
  inventory_item_id: string;
  sku_id: string | null;
  quantity: number;
  destination: string;
  reference: string | null;
  notes: string | null;
  dispatched_at: string;
  recorded_by: string;
  created_at: string;
}

/** View type for the users domain row with joined display fields. */
export interface UserWithRelations extends User {
  department_name: string | null;
  line_name: string | null;
  supervisor_name: string | null;
  avatar_src: string | null;
}

export interface PublicUserSummary {
  id: string;
  full_name: string;
  email: string;
  role: RoleKey;
  is_active: boolean;
}

export interface DepartmentWithRelations extends Department {
  head_user: PublicUserSummary | null;
  line_count: number;
  active_order_count: number;
}

export interface ProductionLineWithRelations extends ProductionLine {
  department_name: string;
  supervisor_name: string | null;
  worker_count: number;
}

export interface ProductSkuWithRelations extends ProductSku {
  department_name: string;
}

export interface ProductionOrderWithRelations extends ProductionOrder {
  sku: ProductSku;
  department_name: string;
  line_name: string;
  supervisor_name: string;
  creator_name: string;
  completed_quantity: number;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  at: string;
  by_name: string;
  note?: string | null;
}

export interface ProductionOrderDetail extends ProductionOrderWithRelations {
  status_history: OrderStatusHistoryEntry[];
}

export interface ProductionAssignmentWithRelations extends ProductionAssignment {
  worker_name: string;
  order_number: string;
  sku_name: string;
  batch_code: string;
  sku_unit: Unit;
}

export interface WorkLogWithRelations extends WorkAndOutputLog {
  worker_name: string;
  reviewer_name: string | null;
  sku_name: string;
  order_number: string;
}

export interface LineIssueWithRelations extends LineIssue {
  line_name: string;
  reporter_name: string;
  resolver_name: string | null;
}

export interface QcInspectionWithRelations extends QcInspection {
  inspector_name: string;
  sku_name: string;
  is_latest: boolean;
}

export interface StockMovementWithRelations extends StockMovement {
  item_name: string;
  item_code: string;
  recorder_name: string;
}

export interface MaterialRequestWithRelations extends MaterialRequest {
  item_name: string;
  item_code: string;
  requester_name: string;
  order_number: string;
  batch_code: string;
}

export interface InventoryItemWithRelations extends InventoryItem {
  sku_name: string | null;
  sku_code: string | null;
}

export interface DispatchLogWithRelations extends DispatchLog {
  item_name: string;
  item_code: string;
  sku_name: string | null;
  recorder_name: string;
}
