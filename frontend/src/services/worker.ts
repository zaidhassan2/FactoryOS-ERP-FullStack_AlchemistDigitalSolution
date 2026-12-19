"use client";

import { apiRequest } from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import type {
  AttendanceListQuery,
  AttendanceListResponse,
  ClockOutRequest,
  CreateWorkLogRequest,
  ManualAttendanceRequest,
  Paginated,
  WorkerShiftResponse,
  WorkerSubmissionQuery,
  WorkerTaskQuery,
} from "@/types/api";
import type {
  AttendanceRecord,
  ProductionAssignmentWithRelations,
  WorkLogWithRelations,
} from "@/types/domain";

export const workerService = {
  shift(date?: string): Promise<WorkerShiftResponse> {
    return apiRequest<WorkerShiftResponse>("GET", ENDPOINTS.worker.shift, {
      query: { date },
    });
  },

  tasks(params: WorkerTaskQuery = {}): Promise<Paginated<ProductionAssignmentWithRelations>> {
    return apiRequest<Paginated<ProductionAssignmentWithRelations>>(
      "GET",
      ENDPOINTS.worker.tasks,
      { query: params }
    );
  },

  completeTask(id: string): Promise<ProductionAssignmentWithRelations> {
    return apiRequest<ProductionAssignmentWithRelations>(
      "PATCH",
      ENDPOINTS.worker.completeTask(id)
    );
  },

  submissions(params: WorkerSubmissionQuery = {}): Promise<Paginated<WorkLogWithRelations & { qc_result: string | null }>> {
    return apiRequest<Paginated<WorkLogWithRelations & { qc_result: string | null }>>(
      "GET",
      ENDPOINTS.worker.submissions,
      { query: params }
    );
  },

  createWorkLog(payload: CreateWorkLogRequest): Promise<WorkLogWithRelations> {
    return apiRequest<WorkLogWithRelations>("POST", ENDPOINTS.workLogs.create, {
      body: payload,
    });
  },

  clockIn(): Promise<AttendanceRecord> {
    return apiRequest<AttendanceRecord>("POST", ENDPOINTS.attendance.clockIn);
  },

  clockOut(payload: ClockOutRequest = {}): Promise<AttendanceRecord> {
    return apiRequest<AttendanceRecord>("POST", ENDPOINTS.attendance.clockOut, {
      body: payload,
    });
  },

  attendance(params: AttendanceListQuery = {}): Promise<AttendanceListResponse> {
    return apiRequest<AttendanceListResponse>("GET", ENDPOINTS.attendance.mine, {
      query: params,
    });
  },

  manualAttendance(payload: ManualAttendanceRequest): Promise<AttendanceRecord> {
    return apiRequest<AttendanceRecord>("POST", ENDPOINTS.attendance.manual, {
      body: payload,
    });
  },
};
