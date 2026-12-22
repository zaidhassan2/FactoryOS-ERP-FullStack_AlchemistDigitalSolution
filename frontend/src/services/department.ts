"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Paginated } from "@/types/api";
import type {
  DepartmentWithRelations,
  LineIssueWithRelations,
  ProductionAssignmentWithRelations,
  ProductionLineWithRelations,
  UserWithRelations,
} from "@/types/domain";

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

export interface DepartmentLineIssueListQuery extends Record<
  string,
  string | number | boolean | undefined
> {
  page?: number;
  page_size?: number;
  status?: "open" | "resolved";
  severity?: string;
  issue_type?: string;
  line_id?: string;
  escalated?: boolean;
  sort?: string;
  order?: "asc" | "desc";
}

export const departmentService = {
  getDepartments(includeInactive = false): Promise<{
    items: DepartmentWithRelations[];
  }> {
    return apiRequest<{ items: DepartmentWithRelations[] }>("GET", ENDPOINTS.departments.list, {
      query: {
        include_inactive: includeInactive ? true : undefined,
      },
    });
  },

  getDepartmentOverview(
    departmentId: string,
    params: { date?: string; date_from?: string; date_to?: string; line_id?: string } = {},
  ): Promise<DepartmentOverviewResponse> {
    return apiRequest<DepartmentOverviewResponse>(
      "GET",
      ENDPOINTS.departments.overview(departmentId),
      { query: params },
    );
  },

  getDepartmentPeople(
    departmentId: string,
    params: { date?: string; shift?: string } = {},
  ): Promise<DepartmentPeopleResponse> {
    return apiRequest<DepartmentPeopleResponse>("GET", ENDPOINTS.departments.people(departmentId), {
      query: params,
    });
  },

  getDepartmentLines(
    departmentId: string,
    params: { include_inactive?: boolean } = {},
  ): Promise<{ items: ProductionLineWithRelations[] }> {
    return apiRequest<{ items: ProductionLineWithRelations[] }>("GET", ENDPOINTS.lines.list, {
      query: {
        department_id: departmentId,
        include_inactive: params.include_inactive ? true : undefined,
      },
    });
  },

  getLineIssues(
    params: DepartmentLineIssueListQuery = {},
  ): Promise<Paginated<LineIssueWithRelations>> {
    return apiRequest("GET", ENDPOINTS.lineIssues.list, { query: params });
  },

  resolveLineIssue(
    id: string,
    payload: { resolution_note: string },
  ): Promise<LineIssueWithRelations> {
    return apiRequest("POST", ENDPOINTS.lineIssues.resolve(id), { body: payload });
  },

  getWorkerOpenAssignments(
    workerId: string,
  ): Promise<Paginated<ProductionAssignmentWithRelations>> {
    return apiRequest("GET", ENDPOINTS.assignments.list, {
      query: { worker_id: workerId, status: "assigned", page_size: 100 },
    });
  },

  updateUserAssignment(
    userId: string,
    payload: { line_id?: string | null; shift?: string | null },
  ): Promise<UserWithRelations> {
    return apiRequest("PATCH", ENDPOINTS.users.assignment(userId), { body: payload });
  },
};
