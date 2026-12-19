"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authService } from "@/services/auth";
import type {
  ChangePasswordRequest,
  LoginRequest,
  SessionUser,
} from "@/types/api";

export const authKeys = {
  session: ["auth", "session"] as const,
};

export function useSession() {
  return useQuery<SessionUser>({
    queryKey: authKeys.session,
    queryFn: async () => {
      const result = await authService.getSession();
      return result.user;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LoginRequest) => authService.login(payload),
    onSuccess: (data) => {
      queryClient.setQueryData<SessionUser>(authKeys.session, data.user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ChangePasswordRequest) =>
      authService.changePassword(payload),
    onSuccess: () => {
      queryClient.setQueryData<SessionUser>(authKeys.session, (previous) =>
        previous ? { ...previous, must_change_password: false } : previous
      );
      void queryClient.invalidateQueries({ queryKey: authKeys.session });
    },
  });
}
