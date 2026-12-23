import type {
  DepartmentWithRelations,
  ProductionLineWithRelations,
  UserWithRelations,
} from "./domain";

export interface DepartmentDailyPoint {
  date: string;
  target: number;
  actual: number;
}

export interface DepartmentOverviewResponse {
  department: DepartmentWithRelations;
  target_vs_actual: { target: number; actual: number };
  daily: DepartmentDailyPoint[];
  qc_pass_rate: number | null;
  attendance_summary: { present: number; total: number };
  efficiency_percent: number;
  open_escalations: number;
  material_usage: Array<{
    item_name: string;
    quantity_used: number;
    unit: string;
  }>;
}

export interface DepartmentPeopleResponse {
  items: Array<{
    user: UserWithRelations;
    line: ProductionLineWithRelations | null;
    attendance_status: "present" | "clocked_in" | "absent" | "leave";
    clock_in: string | null;
    clock_out: string | null;
  }>;
}
