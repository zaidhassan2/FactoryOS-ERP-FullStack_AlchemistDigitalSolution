"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Paginated } from "@/types/api";
import type { RoleKey, UserWithRelations } from "@/types/domain";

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
};
