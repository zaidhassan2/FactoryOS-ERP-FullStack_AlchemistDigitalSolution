"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Paginated } from "@/types/api";
import type {
  DepartmentWithRelations,
  ProductSkuWithRelations,
  ProductionLineWithRelations,
} from "@/types/domain";
import type {
  CreateDepartmentPayload,
  CreateProductionLinePayload,
  CreateSkuPayload,
  UpdateDepartmentPayload,
  UpdateProductionLinePayload,
  UpdateSkuPayload,
} from "@/lib/validation/admin";

export interface ProductionLineListQuery {
  department_id?: string;
  include_inactive?: boolean;
}

export interface SkuListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  department_id?: string;
  include_inactive?: boolean;
}

export const organizationService = {
  getDepartments(includeInactive = false): Promise<{
    items: DepartmentWithRelations[];
  }> {
    return apiRequest<{ items: DepartmentWithRelations[] }>("GET", ENDPOINTS.departments.list, {
      query: {
        include_inactive: includeInactive ? true : undefined,
      },
    });
  },

  getProductionLines(
    params: ProductionLineListQuery = {},
  ): Promise<{ items: ProductionLineWithRelations[] }> {
    return apiRequest<{ items: ProductionLineWithRelations[] }>("GET", ENDPOINTS.lines.list, {
      query: {
        department_id: params.department_id,
        include_inactive: params.include_inactive ? true : undefined,
      },
    });
  },

  getSkus(params: SkuListQuery = {}): Promise<Paginated<ProductSkuWithRelations>> {
    return apiRequest<Paginated<ProductSkuWithRelations>>("GET", ENDPOINTS.skus.list, {
      query: {
        page: params.page,
        page_size: params.page_size,
        search: params.search,
        department_id: params.department_id,
        include_inactive: params.include_inactive ? true : undefined,
      },
    });
  },

  createDepartment(payload: CreateDepartmentPayload): Promise<DepartmentWithRelations> {
    return apiRequest<DepartmentWithRelations>("POST", ENDPOINTS.departments.create, {
      body: payload,
    });
  },
  updateDepartment(id: string, payload: UpdateDepartmentPayload): Promise<DepartmentWithRelations> {
    return apiRequest<DepartmentWithRelations>("PATCH", ENDPOINTS.departments.update(id), {
      body: payload,
    });
  },
  createProductionLine(payload: CreateProductionLinePayload): Promise<ProductionLineWithRelations> {
    return apiRequest<ProductionLineWithRelations>("POST", ENDPOINTS.lines.create, {
      body: payload,
    });
  },
  updateProductionLine(
    id: string,
    payload: UpdateProductionLinePayload,
  ): Promise<ProductionLineWithRelations> {
    return apiRequest<ProductionLineWithRelations>("PATCH", ENDPOINTS.lines.update(id), {
      body: payload,
    });
  },
  createSku(payload: CreateSkuPayload): Promise<ProductSkuWithRelations> {
    return apiRequest<ProductSkuWithRelations>("POST", ENDPOINTS.skus.create, {
      body: payload,
    });
  },
  updateSku(id: string, payload: UpdateSkuPayload): Promise<ProductSkuWithRelations> {
    return apiRequest<ProductSkuWithRelations>("PATCH", ENDPOINTS.skus.update(id), {
      body: payload,
    });
  },
};
