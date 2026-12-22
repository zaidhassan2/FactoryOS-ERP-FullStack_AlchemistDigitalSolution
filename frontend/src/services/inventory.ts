"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  CreateDispatchLogRequest,
  DispatchLogListQuery,
  InventoryItemListQuery,
  InventorySummaryResponse,
  MaterialRequestActionRequest,
  Paginated,
  ReceiveFinishedGoodsRequest,
  ReceiveFinishedGoodsResponse,
  ReceiveSupplyRequest,
  ReceiveSupplyResponse,
  ReceivingQueueResponse,
  StockMovementListQuery,
} from "@/types/api";
import type {
  DispatchLogWithRelations,
  InventoryItemWithRelations,
  MaterialRequestWithRelations,
  StockMovementWithRelations,
} from "@/types/domain";

export const inventoryService = {
  summary(date?: string): Promise<InventorySummaryResponse> {
    return apiRequest<InventorySummaryResponse>("GET", ENDPOINTS.inventory.summary, {
      query: { date },
    });
  },

  items(params: InventoryItemListQuery = {}): Promise<Paginated<InventoryItemWithRelations>> {
    return apiRequest<Paginated<InventoryItemWithRelations>>("GET", ENDPOINTS.inventory.items, {
      query: params,
    });
  },

  receiveSupply(id: string, payload: ReceiveSupplyRequest): Promise<ReceiveSupplyResponse> {
    return apiRequest<ReceiveSupplyResponse>("POST", ENDPOINTS.inventory.receiveSupply(id), {
      body: payload,
    });
  },

  receivingQueue(
    params: {
      page?: number;
      page_size?: number;
      search?: string;
      date_from?: string;
      date_to?: string;
      sort?: string;
      order?: "asc" | "desc";
    } = {},
  ): Promise<ReceivingQueueResponse> {
    return apiRequest<ReceivingQueueResponse>("GET", ENDPOINTS.inventory.receivingQueue, {
      query: params,
    });
  },

  receiveFinishedGoods(
    payload: ReceiveFinishedGoodsRequest,
  ): Promise<ReceiveFinishedGoodsResponse> {
    return apiRequest<ReceiveFinishedGoodsResponse>("POST", ENDPOINTS.inventory.receiveFinished, {
      body: payload,
    });
  },

  stockMovements(
    params: StockMovementListQuery = {},
  ): Promise<Paginated<StockMovementWithRelations>> {
    return apiRequest<Paginated<StockMovementWithRelations>>(
      "GET",
      ENDPOINTS.inventory.stockMovements,
      {
        query: params,
      },
    );
  },

  dispatchLogs(params: DispatchLogListQuery = {}): Promise<Paginated<DispatchLogWithRelations>> {
    return apiRequest<Paginated<DispatchLogWithRelations>>(
      "GET",
      ENDPOINTS.inventory.dispatchLogs,
      {
        query: params,
      },
    );
  },

  createDispatchLog(payload: CreateDispatchLogRequest): Promise<DispatchLogWithRelations> {
    return apiRequest<DispatchLogWithRelations>("POST", ENDPOINTS.inventory.dispatchLogs, {
      body: payload,
    });
  },

  approveMaterialRequest(id: string): Promise<MaterialRequestWithRelations> {
    return apiRequest<MaterialRequestWithRelations>("POST", ENDPOINTS.materialRequests.approve(id));
  },

  rejectMaterialRequest(
    id: string,
    payload: MaterialRequestActionRequest,
  ): Promise<MaterialRequestWithRelations> {
    return apiRequest<MaterialRequestWithRelations>("POST", ENDPOINTS.materialRequests.reject(id), {
      body: payload,
    });
  },

  issueMaterialRequest(
    id: string,
    payload: MaterialRequestActionRequest,
  ): Promise<MaterialRequestWithRelations> {
    return apiRequest<MaterialRequestWithRelations>("POST", ENDPOINTS.materialRequests.issue(id), {
      body: payload,
    });
  },

  materialRequests(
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
  ): Promise<Paginated<MaterialRequestWithRelations>> {
    return apiRequest<Paginated<MaterialRequestWithRelations>>(
      "GET",
      ENDPOINTS.materialRequests.list,
      {
        query: params,
      },
    );
  },
};
