"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  AuthSessionResponse,
  ChangePasswordRequest,
  LoginRequest,
  LoginResponse,
} from "@/types/api";

export const authService = {
  getSession(): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>("GET", ENDPOINTS.auth.session);
  },
  login(payload: LoginRequest): Promise<LoginResponse> {
    return apiRequest<LoginResponse>("POST", ENDPOINTS.auth.login, {
      body: payload,
      skipAuthRedirect: true,
    });
  },
  logout(): Promise<void> {
    return apiRequest<void>("POST", ENDPOINTS.auth.logout);
  },
  changePassword(payload: ChangePasswordRequest): Promise<void> {
    return apiRequest<void>("POST", ENDPOINTS.auth.changePassword, {
      body: payload,
    });
  },
};
