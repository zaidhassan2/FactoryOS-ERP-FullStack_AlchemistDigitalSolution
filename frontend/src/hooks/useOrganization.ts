"use client";

import { useQuery } from "@tanstack/react-query";
import { organizationService } from "@/services/organization";
import type {
  ProductionLineListQuery,
  SkuListQuery,
} from "@/services/organization";
import { usersService } from "@/services/users";
import type { UserListQuery } from "@/services/users";
import type {
  DepartmentWithRelations,
  ProductSkuWithRelations,
  ProductionLineWithRelations,
  UserWithRelations,
} from "@/types/domain";
import type { Paginated } from "@/types/api";

interface QueryOptions {
  enabled?: boolean;
}

export const organizationKeys = {
  departments: (includeInactive: boolean) =>
    ["departments", { includeInactive }] as const,
  lines: (params: ProductionLineListQuery) =>
    ["production-lines", params] as const,
  skus: (params: SkuListQuery) => ["skus", params] as const,
  users: (params: UserListQuery) => ["users", params] as const,
};

export function useDepartments(
  includeInactive = false,
  options?: QueryOptions
) {
  return useQuery<DepartmentWithRelations[]>({
    queryKey: organizationKeys.departments(includeInactive),
    queryFn: async () => {
      const result = await organizationService.getDepartments(includeInactive);
      return result.items;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useProductionLines(
  params: ProductionLineListQuery = {},
  options?: QueryOptions
) {
  return useQuery<ProductionLineWithRelations[]>({
    queryKey: organizationKeys.lines(params),
    queryFn: async () => {
      const result = await organizationService.getProductionLines(params);
      return result.items;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useSkus(params: SkuListQuery = {}, options?: QueryOptions) {
  return useQuery<Paginated<ProductSkuWithRelations>>({
    queryKey: organizationKeys.skus(params),
    queryFn: () => organizationService.getSkus(params),
    enabled: options?.enabled ?? true,
  });
}

export function useUsers(params: UserListQuery = {}, options?: QueryOptions) {
  return useQuery<Paginated<UserWithRelations>>({
    queryKey: organizationKeys.users(params),
    queryFn: () => usersService.list(params),
    enabled: options?.enabled ?? true,
  });
}
