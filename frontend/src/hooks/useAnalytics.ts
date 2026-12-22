"use client";

import { useQuery } from "@tanstack/react-query";
import { analyticsService, type AnalyticsQuery } from "@/services/analytics";

export function useFactoryOverview(params: AnalyticsQuery = {}, refetchInterval?: number) {
  return useQuery({
    queryKey: ["analytics-factory-overview", params],
    queryFn: () => analyticsService.factoryOverview(params),
    refetchInterval,
  });
}

export function useTargetVsActual(params: AnalyticsQuery = {}) {
  return useQuery({
    queryKey: ["analytics-target-vs-actual", params],
    queryFn: () => analyticsService.targetVsActual(params),
  });
}

export function useDefectTrend(params: AnalyticsQuery = {}) {
  return useQuery({
    queryKey: ["analytics-defect-trend", params],
    queryFn: () => analyticsService.defectTrend(params),
  });
}

export function useFactoryReport(
  params: AnalyticsQuery & { period?: "daily" | "weekly" | "monthly" } = {},
) {
  return useQuery({
    queryKey: ["factory-report", params],
    queryFn: () => analyticsService.factoryReport(params),
  });
}
