"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { departmentService } from "@/services/department";
import type { DepartmentLineIssueListQuery } from "@/services/department";
import { getErrorMessage } from "@/lib/api-error";
import { toast } from "sonner";

export function useDepartments(includeInactive = false) {
  return useQuery({
    queryKey: ["departments", { includeInactive }],
    queryFn: () => departmentService.getDepartments(includeInactive),
  });
}

export function useDepartmentOverview(
  departmentId: string | undefined,
  params: { date?: string; date_from?: string; date_to?: string; line_id?: string } = {},
) {
  return useQuery({
    queryKey: ["department-overview", departmentId, params],
    queryFn: () => departmentService.getDepartmentOverview(departmentId!, params),
    enabled: Boolean(departmentId),
  });
}

export function useDepartmentPeople(
  departmentId: string | undefined,
  params: { date?: string; shift?: string } = {},
) {
  return useQuery({
    queryKey: ["department-people", departmentId, params],
    queryFn: () => departmentService.getDepartmentPeople(departmentId!, params),
    enabled: Boolean(departmentId),
  });
}

export function useDepartmentLines(
  departmentId: string | undefined,
  params: { include_inactive?: boolean } = {},
) {
  return useQuery({
    queryKey: ["department-lines", departmentId, params],
    queryFn: () => departmentService.getDepartmentLines(departmentId!, params),
    enabled: Boolean(departmentId),
  });
}

export function useDepartmentLineIssues(params: DepartmentLineIssueListQuery = {}) {
  return useQuery({
    queryKey: ["department-line-issues", params],
    queryFn: () => departmentService.getLineIssues(params),
  });
}

export function useResolveLineIssue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, resolution_note }: { id: string; resolution_note: string }) =>
      departmentService.resolveLineIssue(id, { resolution_note }),
    onSuccess: () => {
      toast.success("Issue resolved");
      void queryClient.invalidateQueries({ queryKey: ["department-line-issues"] });
      void queryClient.invalidateQueries({ queryKey: ["line-issues"] });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

export function useWorkerOpenAssignments(workerId: string | undefined) {
  return useQuery({
    queryKey: ["worker-open-assignments", workerId],
    queryFn: () => departmentService.getWorkerOpenAssignments(workerId!),
    enabled: Boolean(workerId),
  });
}

export function useUpdateUserAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      ...payload
    }: {
      userId: string;
      line_id?: string | null;
      shift?: string | null;
    }) => departmentService.updateUserAssignment(userId, payload),
    onSuccess: () => {
      toast.success("Assignment updated");
      void queryClient.invalidateQueries({ queryKey: ["department-people"] });
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}
