"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  CreateAssignmentRequest,
  CreateLineIssueRequest,
  CreateMaterialRequestRequest,
  EscalateLineIssueRequest,
  LineSummaryResponse,
  LineTeamResponse,
  Paginated,
  ResolveLineIssueRequest,
  ReviewWorkLogRequest,
} from "@/types/api";
import type {
  AssignmentStatus,
  LineIssueWithRelations,
  MaterialRequestStatus,
  MaterialRequestWithRelations,
  ProductionAssignmentWithRelations,
  ProductionLineWithRelations,
  WorkLogStatus,
  WorkLogWithRelations,
} from "@/types/domain";

export interface SupervisorListQuery extends Record<string, string | number | boolean | undefined> {
  page?: number;
  page_size?: number;
  status?: string;
  line_id?: string;
  worker_id?: string;
  production_order_id?: string;
  batch?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export const supervisorService = {
  lineSummary(lineId: string, date?: string): Promise<LineSummaryResponse> {
    return apiRequest<LineSummaryResponse>("GET", ENDPOINTS.lines.summary(lineId), {
      query: { date },
    });
  },
  lineTeam(
    lineId: string,
    params: { date?: string; shift?: string } = {},
  ): Promise<LineTeamResponse> {
    return apiRequest<LineTeamResponse>("GET", ENDPOINTS.lines.team(lineId), {
      query: params,
    });
  },
  lines(): Promise<{ items: ProductionLineWithRelations[] }> {
    return apiRequest<{ items: ProductionLineWithRelations[] }>("GET", ENDPOINTS.lines.list);
  },
  assignments(
    params: SupervisorListQuery = {},
  ): Promise<Paginated<ProductionAssignmentWithRelations>> {
    return apiRequest("GET", ENDPOINTS.assignments.list, { query: params });
  },
  createAssignment(payload: CreateAssignmentRequest): Promise<ProductionAssignmentWithRelations> {
    return apiRequest("POST", ENDPOINTS.assignments.create, { body: payload });
  },
  workLogs(
    params: SupervisorListQuery & { status?: WorkLogStatus } = {},
  ): Promise<Paginated<WorkLogWithRelations>> {
    return apiRequest("GET", ENDPOINTS.workLogs.list, { query: params });
  },
  approveWorkLog(id: string): Promise<WorkLogWithRelations> {
    return apiRequest("POST", ENDPOINTS.workLogs.approve(id));
  },
  rejectWorkLog(id: string, payload: ReviewWorkLogRequest): Promise<WorkLogWithRelations> {
    return apiRequest("POST", ENDPOINTS.workLogs.reject(id), { body: payload });
  },
  materialRequests(
    params: SupervisorListQuery & { status?: MaterialRequestStatus } = {},
  ): Promise<Paginated<MaterialRequestWithRelations>> {
    return apiRequest("GET", ENDPOINTS.materialRequests.list, {
      query: params,
    });
  },
  createMaterialRequest(
    payload: CreateMaterialRequestRequest,
  ): Promise<MaterialRequestWithRelations> {
    return apiRequest("POST", ENDPOINTS.materialRequests.create, {
      body: payload,
    });
  },
  lineIssues(
    params: SupervisorListQuery & {
      status?: "open" | "resolved";
      severity?: string;
      issue_type?: string;
    } = {},
  ): Promise<Paginated<LineIssueWithRelations>> {
    return apiRequest("GET", ENDPOINTS.lineIssues.list, { query: params });
  },
  createLineIssue(payload: CreateLineIssueRequest): Promise<LineIssueWithRelations> {
    return apiRequest("POST", ENDPOINTS.lineIssues.create, { body: payload });
  },
  escalateLineIssue(
    id: string,
    payload: EscalateLineIssueRequest,
  ): Promise<LineIssueWithRelations> {
    return apiRequest("POST", ENDPOINTS.lineIssues.escalate(id), {
      body: payload,
    });
  },
  resolveLineIssue(id: string, payload: ResolveLineIssueRequest): Promise<LineIssueWithRelations> {
    return apiRequest("POST", ENDPOINTS.lineIssues.resolve(id), {
      body: payload,
    });
  },
};

export type { AssignmentStatus };
