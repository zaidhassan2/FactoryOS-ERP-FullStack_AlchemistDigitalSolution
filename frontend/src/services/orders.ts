"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  BatchPreviewResponse,
  CreateOrderRequest,
  Paginated,
  UpdateOrderStatusRequest,
} from "@/types/api";
import type {
  MaterialRequestStatus,
  MaterialRequestWithRelations,
  OrderStatus,
  ProductionOrderDetail,
  ProductionOrderWithRelations,
  QcInspectionWithRelations,
  QcResult,
  StockMovementWithRelations,
  WorkLogStatus,
  WorkLogWithRelations,
} from "@/types/domain";

export type OrderDateField = "created_at" | "due_date";
export type OrderSortField = "created_at" | "due_date" | "batch_code" | "status";

export interface OrderListQuery {
  page?: number;
  page_size?: number;
  status?: OrderStatus;
  department_id?: string;
  line_id?: string;
  batch?: string;
  search?: string;
  date_from?: string;
  date_to?: string;
  date_field?: OrderDateField;
  sort?: OrderSortField;
  order?: "asc" | "desc";
}

export interface NestedListQuery {
  page?: number;
  page_size?: number;
}

export interface WorkLogListQuery extends NestedListQuery {
  status?: WorkLogStatus;
}

export interface MaterialRequestListQuery extends NestedListQuery {
  status?: MaterialRequestStatus;
}

export interface QcInspectionListQuery extends NestedListQuery {
  result?: QcResult;
}

export const ordersService = {
  list(params: OrderListQuery = {}): Promise<Paginated<ProductionOrderWithRelations>> {
    return apiRequest<Paginated<ProductionOrderWithRelations>>(
      "GET",
      ENDPOINTS.orders.list,
      {
        query: {
          page: params.page,
          page_size: params.page_size,
          status: params.status,
          department_id: params.department_id,
          line_id: params.line_id,
          batch: params.batch,
          search: params.search,
          date_from: params.date_from,
          date_to: params.date_to,
          date_field: params.date_field,
          sort: params.sort,
          order: params.order,
        },
      }
    );
  },

  detail(id: string): Promise<ProductionOrderDetail> {
    return apiRequest<ProductionOrderDetail>("GET", ENDPOINTS.orders.detail(id));
  },

  batchPreview(departmentId: string): Promise<BatchPreviewResponse> {
    return apiRequest<BatchPreviewResponse>(
      "GET",
      ENDPOINTS.orders.batchPreview,
      {
        query: { department_id: departmentId },
      }
    );
  },

  create(payload: CreateOrderRequest): Promise<ProductionOrderWithRelations> {
    return apiRequest<ProductionOrderWithRelations>(
      "POST",
      ENDPOINTS.orders.create,
      { body: payload }
    );
  },

  updateStatus(
    id: string,
    payload: UpdateOrderStatusRequest
  ): Promise<ProductionOrderWithRelations> {
    return apiRequest<ProductionOrderWithRelations>(
      "POST",
      ENDPOINTS.orders.status(id),
      { body: payload }
    );
  },

  workLogs(
    id: string,
    params: WorkLogListQuery = {}
  ): Promise<Paginated<WorkLogWithRelations>> {
    return apiRequest<Paginated<WorkLogWithRelations>>(
      "GET",
      ENDPOINTS.orders.workLogs(id),
      {
        query: {
          page: params.page,
          page_size: params.page_size,
          status: params.status,
        },
      }
    );
  },

  materialRequests(
    id: string,
    params: MaterialRequestListQuery = {}
  ): Promise<Paginated<MaterialRequestWithRelations>> {
    return apiRequest<Paginated<MaterialRequestWithRelations>>(
      "GET",
      ENDPOINTS.orders.materialRequests(id),
      {
        query: {
          page: params.page,
          page_size: params.page_size,
          status: params.status,
        },
      }
    );
  },

  qcInspections(
    id: string,
    params: QcInspectionListQuery = {}
  ): Promise<Paginated<QcInspectionWithRelations>> {
    return apiRequest<Paginated<QcInspectionWithRelations>>(
      "GET",
      ENDPOINTS.orders.qcInspections(id),
      {
        query: {
          page: params.page,
          page_size: params.page_size,
          result: params.result,
        },
      }
    );
  },

  stockMovements(
    id: string,
    params: NestedListQuery = {}
  ): Promise<Paginated<StockMovementWithRelations>> {
    return apiRequest<Paginated<StockMovementWithRelations>>(
      "GET",
      ENDPOINTS.orders.stockMovements(id),
      {
        query: {
          page: params.page,
          page_size: params.page_size,
        },
      }
    );
  },
};
