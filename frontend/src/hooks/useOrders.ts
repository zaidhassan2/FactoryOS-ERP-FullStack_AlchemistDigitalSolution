"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ordersService } from "@/services/orders";
import type {
  MaterialRequestListQuery,
  NestedListQuery,
  OrderListQuery,
  QcInspectionListQuery,
  WorkLogListQuery,
} from "@/services/orders";
import type {
  CreateOrderRequest,
  Paginated,
  UpdateOrderStatusRequest,
} from "@/types/api";
import type {
  MaterialRequestWithRelations,
  ProductionOrderDetail,
  ProductionOrderWithRelations,
  QcInspectionWithRelations,
  StockMovementWithRelations,
  WorkLogWithRelations,
} from "@/types/domain";

interface QueryOptions {
  enabled?: boolean;
}

export const orderKeys = {
  all: ["orders"] as const,
  list: (params: OrderListQuery) => ["orders", "list", params] as const,
  detail: (id: string) => ["orders", "detail", id] as const,
  workLogs: (id: string, params: WorkLogListQuery) =>
    ["orders", "detail", id, "work-logs", params] as const,
  materialRequests: (id: string, params: MaterialRequestListQuery) =>
    ["orders", "detail", id, "material-requests", params] as const,
  qcInspections: (id: string, params: QcInspectionListQuery) =>
    ["orders", "detail", id, "qc-inspections", params] as const,
  stockMovements: (id: string, params: NestedListQuery) =>
    ["orders", "detail", id, "stock-movements", params] as const,
  batchPreview: (departmentId: string) =>
    ["orders", "batch-preview", departmentId] as const,
};

export function useOrders(params: OrderListQuery = {}) {
  return useQuery<Paginated<ProductionOrderWithRelations>>({
    queryKey: orderKeys.list(params),
    queryFn: () => ordersService.list(params),
  });
}

export function useOrder(id: string, options?: QueryOptions) {
  return useQuery<ProductionOrderDetail>({
    queryKey: orderKeys.detail(id),
    queryFn: () => ordersService.detail(id),
    enabled: Boolean(id) && (options?.enabled ?? true),
  });
}

export function useOrderWorkLogs(
  id: string,
  params: WorkLogListQuery = {},
  options?: QueryOptions
) {
  return useQuery<Paginated<WorkLogWithRelations>>({
    queryKey: orderKeys.workLogs(id, params),
    queryFn: () => ordersService.workLogs(id, params),
    enabled: Boolean(id) && (options?.enabled ?? true),
  });
}

export function useOrderMaterialRequests(
  id: string,
  params: MaterialRequestListQuery = {},
  options?: QueryOptions
) {
  return useQuery<Paginated<MaterialRequestWithRelations>>({
    queryKey: orderKeys.materialRequests(id, params),
    queryFn: () => ordersService.materialRequests(id, params),
    enabled: Boolean(id) && (options?.enabled ?? true),
  });
}

export function useOrderQcInspections(
  id: string,
  params: QcInspectionListQuery = {},
  options?: QueryOptions
) {
  return useQuery<Paginated<QcInspectionWithRelations>>({
    queryKey: orderKeys.qcInspections(id, params),
    queryFn: () => ordersService.qcInspections(id, params),
    enabled: Boolean(id) && (options?.enabled ?? true),
  });
}

export function useOrderStockMovements(
  id: string,
  params: NestedListQuery = {},
  options?: QueryOptions
) {
  return useQuery<Paginated<StockMovementWithRelations>>({
    queryKey: orderKeys.stockMovements(id, params),
    queryFn: () => ordersService.stockMovements(id, params),
    enabled: Boolean(id) && (options?.enabled ?? true),
  });
}

export function useBatchPreview(departmentId: string, options?: QueryOptions) {
  return useQuery({
    queryKey: orderKeys.batchPreview(departmentId),
    queryFn: () => ordersService.batchPreview(departmentId),
    enabled: Boolean(departmentId) && (options?.enabled ?? true),
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionOrderWithRelations,
    Error,
    CreateOrderRequest
  >({
    mutationFn: (payload) => ordersService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
  });
}

export function useUpdateOrderStatus(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionOrderWithRelations,
    Error,
    UpdateOrderStatusRequest
  >({
    mutationFn: (payload) => ordersService.updateStatus(orderId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
  });
}
