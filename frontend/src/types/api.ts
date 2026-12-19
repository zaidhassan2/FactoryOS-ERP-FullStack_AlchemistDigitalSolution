import type { RoleKey, UserWithRelations } from "@/types/domain";

export interface SessionUser extends UserWithRelations {
  home_route: string;
}

export interface AuthSessionResponse {
  user: SessionUser;
  csrf_token: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: SessionUser;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface CreateOrderRequest {
  sku_id: string;
  department_id: string;
  line_id: string;
  supervisor_id: string;
  target_quantity: number;
  due_date: string;
}

export interface BatchPreviewResponse {
  batch_code: string;
}

export interface UpdateOrderStatusRequest {
  action: "complete" | "cancel";
  reason?: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface ListQuery {
  page?: number;
  page_size?: number;
  sort?: string;
  order?: "asc" | "desc";
  search?: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    field_errors?: Record<string, string>;
  };
}

export interface ApiErrorInfo {
  code: string;
  message: string;
  field_errors?: Record<string, string>;
}

export type RoleCounts = Record<RoleKey, number>;
