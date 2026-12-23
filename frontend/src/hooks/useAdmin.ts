"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { adminService, type AuditLogQuery } from "@/services/admin";
import { organizationService, type ProductionLineListQuery } from "@/services/organization";
import {
  usersService,
  type CreateUserRequest,
  type UpdateUserRequest,
  type UserActivityQuery,
  type UserListQuery,
} from "@/services/users";
import type {
  CreateDepartmentPayload,
  CreateProductionLinePayload,
  CreateSkuPayload,
  UpdateDepartmentPayload,
  UpdateProductionLinePayload,
  UpdateSkuPayload,
} from "@/lib/validation/admin";
import type { Paginated } from "@/types/api";
import type { AuditLog } from "@/types/domain";

export const adminKeys = {
  summary: ["admin", "summary"] as const,
  auditLogs: (params: AuditLogQuery) => ["admin", "audit-logs", params] as const,
  userActivity: (userId: string, params: UserActivityQuery) =>
    ["admin", "user-activity", userId, params] as const,
};

function invalidateWorkspace(queryClient: ReturnType<typeof useQueryClient>): void {
  for (const key of [
    ["admin"],
    ["users"],
    ["departments"],
    ["production-lines"],
    ["skus"],
    ["department-overview"],
    ["department-people"],
    ["department-line-issues"],
    ["analytics-factory-overview"],
    ["analytics-target-vs-actual"],
    ["analytics-defect-trend"],
    ["factory-report"],
    ["orders"],
    ["qc"],
    ["inventory"],
    ["supervisor"],
    ["worker"],
  ]) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

export function useAdminSummary() {
  return useQuery({
    queryKey: adminKeys.summary,
    queryFn: () => adminService.summary(),
    refetchInterval: 60_000,
  });
}

export function useAdminAuditLogs(params: AuditLogQuery = {}) {
  return useQuery({
    queryKey: adminKeys.auditLogs(params),
    queryFn: () => adminService.auditLogs(params),
  });
}

export function useUserActivity(
  userId: string | undefined,
  params: UserActivityQuery = {},
  enabled = true,
) {
  return useQuery<Paginated<AuditLog>>({
    queryKey: adminKeys.userActivity(userId ?? "", params),
    queryFn: () => usersService.activity(userId ?? "", params),
    enabled: Boolean(userId) && enabled,
  });
}

export function useAdminUsers(params: UserListQuery = {}, enabled = true) {
  return useQuery({
    queryKey: ["users", params],
    queryFn: () => usersService.list(params),
    enabled,
  });
}

export function useAdminProductionLines(params: ProductionLineListQuery = {}, enabled = true) {
  return useQuery({
    queryKey: ["production-lines", params],
    queryFn: async () => {
      const result = await organizationService.getProductionLines(params);
      return result.items;
    },
    enabled,
  });
}

export function useAdminUserDetail(userId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "user-detail", userId ?? ""],
    queryFn: () => usersService.detail(userId ?? ""),
    enabled: Boolean(userId),
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUserRequest) => usersService.create(payload),
    gcTime: 0,
    onSuccess: () => {
      toast.success("User created");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create the user.");
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateUserRequest }) =>
      usersService.update(id, payload),
    onSuccess: () => {
      toast.success("User updated");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update the user.");
    },
  });
}

export function useDeactivateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      usersService.deactivate(id, { reason }),
    onSuccess: () => {
      toast.success("User deactivated");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not deactivate the user.");
    },
  });
}

export function useReactivateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      usersService.reactivate(id, { reason }),
    onSuccess: () => {
      toast.success("User reactivated");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not reactivate the user.");
    },
  });
}

export function useResetUserPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => usersService.resetPassword(id),
    gcTime: 0,
    onSuccess: () => {
      toast.success("Temporary password generated");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not reset the password.");
    },
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDepartmentPayload) => organizationService.createDepartment(payload),
    onSuccess: () => {
      toast.success("Department created");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create the department.");
    },
  });
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDepartmentPayload }) =>
      organizationService.updateDepartment(id, payload),
    onSuccess: () => {
      toast.success("Department updated");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update the department.");
    },
  });
}

export function useCreateLine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateProductionLinePayload) =>
      organizationService.createProductionLine(payload),
    onSuccess: () => {
      toast.success("Production line created");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create the line.");
    },
  });
}

export function useUpdateLine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateProductionLinePayload }) =>
      organizationService.updateProductionLine(id, payload),
    onSuccess: () => {
      toast.success("Production line updated");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update the line.");
    },
  });
}

export function useCreateSku() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSkuPayload) => organizationService.createSku(payload),
    onSuccess: () => {
      toast.success("SKU created");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create the SKU.");
    },
  });
}

export function useUpdateSku() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateSkuPayload }) =>
      organizationService.updateSku(id, payload),
    onSuccess: () => {
      toast.success("SKU updated");
      invalidateWorkspace(queryClient);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update the SKU.");
    },
  });
}
