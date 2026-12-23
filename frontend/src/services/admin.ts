"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type { Paginated } from "@/types/api";
import type { AuditLog, RoleKey } from "@/types/domain";

export type AdminRoleCounts = Record<RoleKey, number>;

export interface AdminSummaryResponse {
  generated_at: string;
  total_users: number;
  active_users: number;
  inactive_users: number;
  users_by_role: AdminRoleCounts;
  active_users_by_role: AdminRoleCounts;
  must_change_password_count: number;
  failed_logins_24h: number;
  recent_activity: AuditLog[];
}

export interface AuditLogQuery extends Record<string, string | number | boolean | undefined> {
  page?: number;
  page_size?: number;
  search?: string;
  actor_id?: string;
  actor_role?: RoleKey;
  action?: string;
  table_name?: string;
  date_from?: string;
  date_to?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export const adminService = {
  summary(): Promise<AdminSummaryResponse> {
    return apiRequest<AdminSummaryResponse>("GET", ENDPOINTS.admin.summary);
  },
  auditLogs(params: AuditLogQuery = {}): Promise<Paginated<AuditLog>> {
    return apiRequest<Paginated<AuditLog>>("GET", ENDPOINTS.admin.auditLogs, {
      query: params,
    });
  },
};
