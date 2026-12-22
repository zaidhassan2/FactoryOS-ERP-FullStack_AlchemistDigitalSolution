"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supervisorService, type SupervisorListQuery } from "@/services/supervisor";
import type {
  CreateAssignmentRequest,
  CreateLineIssueRequest,
  CreateMaterialRequestRequest,
  EscalateLineIssueRequest,
  ResolveLineIssueRequest,
} from "@/types/api";
import type { MaterialRequestStatus, WorkLogStatus } from "@/types/domain";
import { orderKeys } from "@/hooks/useOrders";

interface QueryOptions {
  enabled?: boolean;
}

export const supervisorKeys = {
  all: ["supervisor"] as const,
  summary: (lineId: string, date: string) => ["supervisor", "summary", lineId, date] as const,
  team: (lineId: string, date: string, shift?: string) =>
    ["supervisor", "team", lineId, date, shift] as const,
  lines: ["supervisor", "lines"] as const,
  assignments: (params: SupervisorListQuery) => ["supervisor", "assignments", params] as const,
  workLogs: (params: SupervisorListQuery & { status?: WorkLogStatus }) =>
    ["supervisor", "work-logs", params] as const,
  materialRequests: (params: SupervisorListQuery & { status?: MaterialRequestStatus }) =>
    ["supervisor", "material-requests", params] as const,
  lineIssues: (
    params: SupervisorListQuery & {
      status?: "open" | "resolved";
      severity?: string;
      issue_type?: string;
    },
  ) => ["supervisor", "line-issues", params] as const,
};

export function useSupervisorLines(options?: QueryOptions) {
  return useQuery({
    queryKey: supervisorKeys.lines,
    queryFn: () => supervisorService.lines(),
    enabled: options?.enabled ?? true,
  });
}
export function useLineSummary(lineId: string, date: string, options?: QueryOptions) {
  return useQuery({
    queryKey: supervisorKeys.summary(lineId, date),
    queryFn: () => supervisorService.lineSummary(lineId, date),
    enabled: Boolean(lineId) && (options?.enabled ?? true),
  });
}
export function useLineTeam(lineId: string, date: string, shift?: string, options?: QueryOptions) {
  return useQuery({
    queryKey: supervisorKeys.team(lineId, date, shift),
    queryFn: () => supervisorService.lineTeam(lineId, { date, shift }),
    enabled: Boolean(lineId) && (options?.enabled ?? true),
  });
}
export function useAssignments(params: SupervisorListQuery = {}) {
  return useQuery({
    queryKey: supervisorKeys.assignments(params),
    queryFn: () => supervisorService.assignments(params),
  });
}
export function useReviewQueue(params: SupervisorListQuery & { status?: WorkLogStatus } = {}) {
  return useQuery({
    queryKey: supervisorKeys.workLogs(params),
    queryFn: () => supervisorService.workLogs(params),
  });
}
export function useSupervisorMaterialRequests(
  params: SupervisorListQuery & { status?: MaterialRequestStatus } = {},
) {
  return useQuery({
    queryKey: supervisorKeys.materialRequests(params),
    queryFn: () => supervisorService.materialRequests(params),
  });
}
export function useSupervisorLineIssues(
  params: SupervisorListQuery & {
    status?: "open" | "resolved";
    severity?: string;
    issue_type?: string;
  } = {},
) {
  return useQuery({
    queryKey: supervisorKeys.lineIssues(params),
    queryFn: () => supervisorService.lineIssues(params),
  });
}

function useSupervisorMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidate: () => readonly (readonly unknown[])[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of invalidate()) void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useCreateAssignment() {
  return useSupervisorMutation(
    (payload: CreateAssignmentRequest) => supervisorService.createAssignment(payload),
    () => [supervisorKeys.all, orderKeys.all],
  );
}
export function useApproveWorkLog() {
  return useSupervisorMutation(
    (id: string) => supervisorService.approveWorkLog(id),
    () => [supervisorKeys.all, orderKeys.all],
  );
}
export function useRejectWorkLog() {
  return useSupervisorMutation(
    ({ id, payload }: { id: string; payload: { reason: string } }) =>
      supervisorService.rejectWorkLog(id, payload),
    () => [supervisorKeys.all, orderKeys.all],
  );
}
export function useCreateMaterialRequest() {
  return useSupervisorMutation(
    (payload: CreateMaterialRequestRequest) => supervisorService.createMaterialRequest(payload),
    () => [supervisorKeys.all],
  );
}
export function useCreateLineIssue() {
  return useSupervisorMutation(
    (payload: CreateLineIssueRequest) => supervisorService.createLineIssue(payload),
    () => [supervisorKeys.all],
  );
}
export function useEscalateLineIssue() {
  return useSupervisorMutation(
    ({ id, payload }: { id: string; payload: EscalateLineIssueRequest }) =>
      supervisorService.escalateLineIssue(id, payload),
    () => [supervisorKeys.all],
  );
}
export function useResolveLineIssue() {
  return useSupervisorMutation(
    ({ id, payload }: { id: string; payload: ResolveLineIssueRequest }) =>
      supervisorService.resolveLineIssue(id, payload),
    () => [supervisorKeys.all],
  );
}
