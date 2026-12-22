"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qcService } from "@/services/qc";
import type { CreateQcInspectionRequest, QcInspectionListQuery } from "@/types/api";
import { orderKeys } from "@/hooks/useOrders";

interface QueryOptions {
  enabled?: boolean;
}

export const qcKeys = {
  all: ["qc"] as const,
  summary: (date?: string) => ["qc", "summary", date] as const,
  queue: (params: Record<string, unknown>) => ["qc", "queue", params] as const,
  queueDetail: (logId: string) => ["qc", "queue", "detail", logId] as const,
  history: (params: QcInspectionListQuery) => ["qc", "history", params] as const,
  defectTrend: (params: Record<string, unknown>) => ["qc", "defect-trend", params] as const,
  topDefects: (params: Record<string, unknown>) => ["qc", "top-defects", params] as const,
};

export function useQcSummary(date?: string, options?: QueryOptions) {
  return useQuery({
    queryKey: qcKeys.summary(date),
    queryFn: () => qcService.summary(date),
    enabled: options?.enabled ?? true,
  });
}

export function useQcQueue(
  params: {
    page?: number;
    page_size?: number;
    search?: string;
    sort?: string;
    order?: "asc" | "desc";
  } = {},
) {
  return useQuery({
    queryKey: qcKeys.queue(params),
    queryFn: () => qcService.queue(params),
  });
}

export function useQcQueueDetail(logId: string, options?: QueryOptions) {
  return useQuery({
    queryKey: qcKeys.queueDetail(logId),
    queryFn: () => qcService.queueDetail(logId),
    enabled: Boolean(logId) && (options?.enabled ?? true),
  });
}

export function useQcHistory(params: QcInspectionListQuery = {}) {
  return useQuery({
    queryKey: qcKeys.history(params),
    queryFn: () => qcService.history(params),
  });
}

export function useQcDefectTrend(
  params: {
    date_from?: string;
    date_to?: string;
    department_id?: string;
    line_id?: string;
    group_by?: "day" | "week";
  } = {},
) {
  return useQuery({
    queryKey: qcKeys.defectTrend(params),
    queryFn: () => qcService.defectTrend(params),
  });
}

export function useQcTopDefects(
  params: { date_from?: string; date_to?: string; limit?: number } = {},
) {
  return useQuery({
    queryKey: qcKeys.topDefects(params),
    queryFn: () => qcService.topDefects(params),
  });
}

export function useCreateQcInspection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateQcInspectionRequest) => qcService.inspect(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qcKeys.all });
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
  });
}
