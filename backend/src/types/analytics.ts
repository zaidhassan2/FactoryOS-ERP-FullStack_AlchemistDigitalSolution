import type { InventoryItemWithRelations } from "./domain";

export interface AnalyticsOrderCounts {
  pending: number;
  in_progress: number;
  completed: number;
  cancelled: number;
  due_today: number;
  overdue: number;
}

export interface AnalyticsAlert {
  kind: "overdue_orders" | "low_stock" | "critical_line_issues" | "qc_rework_backlog";
  severity: "low" | "medium" | "high" | "critical";
  count: number;
  message: string;
  link: string;
}

export interface AnalyticsDepartmentRow {
  id: string;
  name: string;
  target: number;
  actual: number;
  efficiency_percent: number | null;
  pass_rate: number | null;
  open_issues: number;
}

export interface AnalyticsFactoryOverviewResponse {
  date: string;
  orders: AnalyticsOrderCounts;
  production: {
    target: number;
    actual: number;
    efficiency_percent: number | null;
  };
  quality: {
    pass_rate: number | null;
    defect_rate: number | null;
    inspected_units: number;
    defective_units: number;
  };
  workforce: {
    workers_present: number;
    workers_total: number;
    supervisors_on_shift: number;
  };
  inventory: {
    low_stock_count: number;
    finished_goods_units: number;
    pending_material_requests: number;
  };
  departments: AnalyticsDepartmentRow[];
  alerts: AnalyticsAlert[];
}

export interface AnalyticsTargetVsActualResponse {
  items: Array<{ date: string; target: number; actual: number }>;
}

export interface AnalyticsDefectTrendResponse {
  items: Array<{
    date: string;
    defective_units: number;
    inspected_units: number;
    defect_rate: number | null;
  }>;
  top_defects: Array<{
    defect_reason: string;
    defective_units: number;
    inspection_count: number;
  }>;
}

export interface FactoryReportDepartmentRow {
  department_id: string;
  department_name: string;
  target: number;
  actual: number;
  efficiency_percent: number | null;
  pass_rate: number | null;
  inspected_units: number;
  defective_units: number;
  defect_rate: number | null;
}

export interface FactoryReportBreakdownRow {
  period_start: string;
  target: number;
  actual: number;
  efficiency_percent: number | null;
  inspected_units: number;
  defective_units: number;
  defect_rate: number | null;
}

export interface FactoryReportResponse {
  period: "daily" | "weekly" | "monthly";
  date_from: string;
  date_to: string;
  totals: {
    target: number;
    actual: number;
    efficiency_percent: number | null;
    pass_rate: number | null;
    inspected_units: number;
    defective_units: number;
    defect_rate: number | null;
    low_stock_items: number;
  };
  departments: FactoryReportDepartmentRow[];
  breakdown: FactoryReportBreakdownRow[];
  top_defects: Array<{
    defect_reason: string;
    defective_units: number;
    inspection_count: number;
    }>;
  low_stock: InventoryItemWithRelations[];
}
