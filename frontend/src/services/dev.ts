"use client";

import { apiRequest } from "@/lib/api";
import type { RoleKey } from "@/types/domain";
import type { SessionUser } from "@/types/api";

export interface DemoAccount {
  role: RoleKey;
  label: string;
  full_name: string;
  email: string;
  password: string;
}

export interface DemoAccountsResponse {
  accounts: DemoAccount[];
  total_users: number;
}

export const devService = {
  getDemoAccounts(): Promise<DemoAccountsResponse> {
    return apiRequest<DemoAccountsResponse>("GET", "/dev/mock/accounts", {
      skipAuthRedirect: true,
    });
  },
  switchRole(role: RoleKey): Promise<{ user: SessionUser }> {
    return apiRequest<{ user: SessionUser }>("POST", "/dev/mock/switch", {
      body: { role },
    });
  },
  resetDemoData(): Promise<{ user: SessionUser }> {
    return apiRequest<{ user: SessionUser }>("POST", "/dev/mock/reset");
  },
};
