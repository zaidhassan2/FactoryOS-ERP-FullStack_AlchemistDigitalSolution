"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Paginated } from "@/types/api";
import type { AuditLog, RoleKey, Shift, UserWithRelations } from "@/types/domain";

export interface UserListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  role?: RoleKey;
  department_id?: string;
  line_id?: string;
  status?: "active" | "inactive";
  sort?: string;
  order?: "asc" | "desc";
}

export interface CreateUserRequest {
  full_name: string;
  email: string;
  role: RoleKey;
  department_id?: string | null;
  line_id?: string | null;
  shift?: Shift | null;
}

export interface UpdateUserRequest {
  full_name?: string;
  role?: RoleKey;
  department_id?: string | null;
  line_id?: string | null;
  shift?: Shift | null;
}

export interface UserReasonRequest {
  reason: string;
}

export interface TemporaryPasswordResponse {
  user: UserWithRelations;
  temporary_password: string;
}

export interface UserActivityQuery {
  page?: number;
  page_size?: number;
}

export const usersService = {
  list(params: UserListQuery = {}): Promise<Paginated<UserWithRelations>> {
    return apiRequest<Paginated<UserWithRelations>>("GET", ENDPOINTS.users.list, {
      query: {
        page: params.page,
        page_size: params.page_size,
        search: params.search,
        role: params.role,
        department_id: params.department_id,
        line_id: params.line_id,
        status: params.status,
        sort: params.sort,
        order: params.order,
      },
    });
  },
  detail(id: string): Promise<UserWithRelations> {
    return apiRequest<UserWithRelations>("GET", ENDPOINTS.users.detail(id));
  },
  create(payload: CreateUserRequest): Promise<TemporaryPasswordResponse> {
    return apiRequest<TemporaryPasswordResponse>("POST", ENDPOINTS.users.create, {
      body: payload,
    });
  },
  update(id: string, payload: UpdateUserRequest): Promise<UserWithRelations> {
    return apiRequest<UserWithRelations>("PATCH", ENDPOINTS.users.update(id), {
      body: payload,
    });
  },
  deactivate(id: string, payload: UserReasonRequest): Promise<UserWithRelations> {
    return apiRequest<UserWithRelations>("POST", ENDPOINTS.users.deactivate(id), {
      body: payload,
    });
  },
  reactivate(id: string, payload: UserReasonRequest): Promise<UserWithRelations> {
    return apiRequest<UserWithRelations>("POST", ENDPOINTS.users.reactivate(id), {
      body: payload,
    });
  },
  resetPassword(id: string): Promise<TemporaryPasswordResponse> {
    return apiRequest<TemporaryPasswordResponse>("POST", ENDPOINTS.users.resetPassword(id), {
      body: {},
    });
  },
  activity(id: string, params: UserActivityQuery = {}): Promise<Paginated<AuditLog>> {
    return apiRequest<Paginated<AuditLog>>("GET", ENDPOINTS.users.activity(id), {
      query: {
        page: params.page,
        page_size: params.page_size,
      },
    });
  },
};
