"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { workerService } from "@/services/worker";
import type {
  AttendanceListQuery,
  ClockOutRequest,
  CreateWorkLogRequest,
  ManualAttendanceRequest,
  WorkerSubmissionQuery,
  WorkerTaskQuery,
} from "@/types/api";
import { orderKeys } from "@/hooks/useOrders";
import { supervisorKeys } from "@/hooks/useSupervisor";

interface QueryOptions {
  enabled?: boolean;
}

export const workerKeys = {
  all: ["worker"] as const,
  shift: (date?: string) => ["worker", "shift", date] as const,
  tasks: (params: WorkerTaskQuery) => ["worker", "tasks", params] as const,
  submissions: (params: WorkerSubmissionQuery) => ["worker", "submissions", params] as const,
  attendance: (params: AttendanceListQuery) => ["worker", "attendance", params] as const,
};

export function useWorkerShift(date?: string, options?: QueryOptions) {
  return useQuery({
    queryKey: workerKeys.shift(date),
    queryFn: () => workerService.shift(date),
    enabled: options?.enabled ?? true,
    refetchInterval: 30000,
  });
}

export function useWorkerTasks(params: WorkerTaskQuery = {}) {
  return useQuery({
    queryKey: workerKeys.tasks(params),
    queryFn: () => workerService.tasks(params),
  });
}

export function useWorkerSubmissions(params: WorkerSubmissionQuery = {}) {
  return useQuery({
    queryKey: workerKeys.submissions(params),
    queryFn: () => workerService.submissions(params),
  });
}

export function useMyAttendance(params: AttendanceListQuery = {}) {
  return useQuery({
    queryKey: workerKeys.attendance(params),
    queryFn: () => workerService.attendance(params),
  });
}

function useWorkerMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidate: () => readonly (readonly unknown[])[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of invalidate()) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}

export function useCompleteTask() {
  return useWorkerMutation(
    (id: string) => workerService.completeTask(id),
    () => [workerKeys.all, supervisorKeys.all],
  );
}

export function useCreateWorkLog() {
  return useWorkerMutation(
    (payload: CreateWorkLogRequest) => workerService.createWorkLog(payload),
    () => [workerKeys.all, orderKeys.all, supervisorKeys.all],
  );
}

export function useClockIn() {
  return useWorkerMutation(
    () => workerService.clockIn(),
    () => [workerKeys.all],
  );
}

export function useClockOut() {
  return useWorkerMutation(
    (payload: ClockOutRequest) => workerService.clockOut(payload),
    () => [workerKeys.all],
  );
}

export function useManualAttendance() {
  return useWorkerMutation(
    (payload: ManualAttendanceRequest) => workerService.manualAttendance(payload),
    () => [workerKeys.all],
  );
}
