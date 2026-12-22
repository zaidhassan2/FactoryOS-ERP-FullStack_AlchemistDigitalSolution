"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryService } from "@/services/inventory";
import type {
  CreateDispatchLogRequest,
  DispatchLogListQuery,
  InventoryItemListQuery,
  ReceiveFinishedGoodsRequest,
  ReceiveSupplyRequest,
  StockMovementListQuery,
} from "@/types/api";
import { orderKeys } from "@/hooks/useOrders";

interface QueryOptions {
  enabled?: boolean;
}

export const inventoryKeys = {
  all: ["inventory"] as const,
  summary: (date?: string) => ["inventory", "summary", date] as const,
  items: (params: InventoryItemListQuery) => ["inventory", "items", params] as const,
  receivingQueue: (params: Record<string, unknown>) =>
    ["inventory", "receiving-queue", params] as const,
  stockMovements: (params: StockMovementListQuery) =>
    ["inventory", "stock-movements", params] as const,
  dispatchLogs: (params: DispatchLogListQuery) => ["inventory", "dispatch-logs", params] as const,
  materialRequests: (params: Record<string, unknown>) =>
    ["inventory", "material-requests", params] as const,
};

export function useInventorySummary(date?: string, options?: QueryOptions) {
  return useQuery({
    queryKey: inventoryKeys.summary(date),
    queryFn: () => inventoryService.summary(date),
    enabled: options?.enabled ?? true,
  });
}

export function useInventoryItems(params: InventoryItemListQuery = {}) {
  return useQuery({
    queryKey: inventoryKeys.items(params),
    queryFn: () => inventoryService.items(params),
  });
}

export function useReceivingQueue(
  params: {
    page?: number;
    page_size?: number;
    search?: string;
    date_from?: string;
    date_to?: string;
    sort?: string;
    order?: "asc" | "desc";
  } = {},
) {
  return useQuery({
    queryKey: inventoryKeys.receivingQueue(params),
    queryFn: () => inventoryService.receivingQueue(params),
  });
}

export function useStockMovements(params: StockMovementListQuery = {}) {
  return useQuery({
    queryKey: inventoryKeys.stockMovements(params),
    queryFn: () => inventoryService.stockMovements(params),
  });
}

export function useDispatchLogs(params: DispatchLogListQuery = {}) {
  return useQuery({
    queryKey: inventoryKeys.dispatchLogs(params),
    queryFn: () => inventoryService.dispatchLogs(params),
  });
}

export function useInventoryMaterialRequests(
  params: {
    page?: number;
    page_size?: number;
    status?: string;
    production_order_id?: string;
    date_from?: string;
    date_to?: string;
    sort?: string;
    order?: "asc" | "desc";
  } = {},
) {
  return useQuery({
    queryKey: inventoryKeys.materialRequests(params),
    queryFn: () => inventoryService.materialRequests(params),
  });
}

function useInventoryMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidate: () => readonly (readonly unknown[])[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of invalidate()) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}

export function useReceiveSupply() {
  return useInventoryMutation(
    ({ id, payload }: { id: string; payload: ReceiveSupplyRequest }) =>
      inventoryService.receiveSupply(id, payload),
    () => [inventoryKeys.all, orderKeys.all],
  );
}

export function useReceiveFinishedGoods() {
  return useInventoryMutation(
    (payload: ReceiveFinishedGoodsRequest) => inventoryService.receiveFinishedGoods(payload),
    () => [inventoryKeys.all, orderKeys.all],
  );
}

export function useCreateDispatchLog() {
  return useInventoryMutation(
    (payload: CreateDispatchLogRequest) => inventoryService.createDispatchLog(payload),
    () => [inventoryKeys.all],
  );
}

export function useApproveMaterialRequest() {
  return useInventoryMutation(
    (id: string) => inventoryService.approveMaterialRequest(id),
    () => [inventoryKeys.all, orderKeys.all],
  );
}

export function useRejectMaterialRequest() {
  return useInventoryMutation(
    ({ id, payload }: { id: string; payload: { reason: string } }) =>
      inventoryService.rejectMaterialRequest(id, payload),
    () => [inventoryKeys.all, orderKeys.all],
  );
}

export function useIssueMaterialRequest() {
  return useInventoryMutation(
    ({ id, payload }: { id: string; payload: { quantity_issued?: number } }) =>
      inventoryService.issueMaterialRequest(id, payload),
    () => [inventoryKeys.all, orderKeys.all],
  );
}
