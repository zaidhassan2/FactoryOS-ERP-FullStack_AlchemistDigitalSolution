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
} from "@/types/domain";

export interface MockHandlerRequest {
  method: string;
  path: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  csrfHeader?: string | null;
}

export interface MockHandlerResponse {
  status: number;
  body: unknown;
}

export interface FailedLoginAttempt {
  id: string;
  email: string;
  attempted_at: string;
}

export interface MockDatabase {
  departments: Department[];
  users: User[];
  production_lines: ProductionLine[];
  products_skus: ProductSku[];
  inventory_items: InventoryItem[];
  production_orders: ProductionOrder[];
  work_and_output_logs: WorkAndOutputLog[];
  qc_inspections: QcInspection[];
  stock_movements: StockMovement[];
  audit_logs: AuditLog[];
  production_assignments: ProductionAssignment[];
  attendance_records: AttendanceRecord[];
  material_requests: MaterialRequest[];
  line_issues: LineIssue[];
  dispatch_logs: DispatchLog[];
  failed_login_attempts: FailedLoginAttempt[];
  passwords: Record<string, string>;
}
