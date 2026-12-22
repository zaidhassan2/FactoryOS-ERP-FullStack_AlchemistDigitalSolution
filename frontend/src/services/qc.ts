"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  CreateQcInspectionRequest,
  Paginated,
  QcDefectTrendResponse,
  QcInspectionListQuery,
  QcQueueDetailResponse,
  QcQueueResponse,
  QcSummaryResponse,
  QcTopDefectsResponse,
} from "@/types/api";
import type { QcInspectionWithRelations } from "@/types/domain";

export const qcService = {
  summary(date?: string): Promise<QcSummaryResponse> {
    return apiRequest<QcSummaryResponse>("GET", ENDPOINTS.qc.summary, {
      query: { date },
    });
  },

  queue(
    params: {
      page?: number;
      page_size?: number;
      search?: string;
      sort?: string;
      order?: "asc" | "desc";
    } = {},
  ): Promise<QcQueueResponse> {
    return apiRequest<QcQueueResponse>("GET", ENDPOINTS.qc.queue, {
      query: params,
    });
  },

  queueDetail(logId: string): Promise<QcQueueDetailResponse> {
    return apiRequest<QcQueueDetailResponse>("GET", ENDPOINTS.qc.queueDetail(logId));
  },

  inspect(payload: CreateQcInspectionRequest): Promise<QcInspectionWithRelations> {
    return apiRequest<QcInspectionWithRelations>("POST", ENDPOINTS.qc.inspect, {
      body: payload,
    });
  },

  history(params: QcInspectionListQuery = {}): Promise<Paginated<QcInspectionWithRelations>> {
    return apiRequest<Paginated<QcInspectionWithRelations>>("GET", ENDPOINTS.qc.history, {
      query: params,
    });
  },

  defectTrend(
    params: {
      date_from?: string;
      date_to?: string;
      department_id?: string;
      line_id?: string;
      group_by?: "day" | "week";
    } = {},
  ): Promise<QcDefectTrendResponse> {
    return apiRequest<QcDefectTrendResponse>("GET", ENDPOINTS.qc.defectTrend, {
      query: params,
    });
  },

  topDefects(
    params: { date_from?: string; date_to?: string; limit?: number } = {},
  ): Promise<QcTopDefectsResponse> {
    return apiRequest<QcTopDefectsResponse>("GET", ENDPOINTS.qc.topDefects, {
      query: params,
    });
  },
};
