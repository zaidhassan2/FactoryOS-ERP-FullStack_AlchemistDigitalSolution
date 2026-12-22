"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Clock, ClipboardList, Timer, FileText } from "lucide-react";
import {
  useWorkerShift,
  useWorkerTasks,
  useWorkerSubmissions,
  useMyAttendance,
  useClockIn,
  useClockOut,
} from "@/hooks/useWorker";
import { todayDateOnly } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input } from "@/components/ui/FormField";
import { formatDateTime, formatShift } from "@/lib/utils";
import { getErrorMessage } from "@/lib/api-error";
import type { WorkLogWithRelations } from "@/types/domain";
import type { ProductionAssignmentWithRelations } from "@/types/domain";

function formatElapsed(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

const taskColumns: DataTableColumn<ProductionAssignmentWithRelations>[] = [
  {
    key: "order",
    header: "Order",
    render: (row) => (
      <div>
        <p className="font-normal">{row.order_number}</p>
        <p className="text-xs text-[#666157]">{row.batch_code}</p>
      </div>
    ),
  },
  {
    key: "target",
    header: "Target",
    render: (row) => (
      <span className="tabular-nums">
        {row.unit_target} {row.sku_unit}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.status} />,
  },
];

const submissionColumns: DataTableColumn<WorkLogWithRelations & { qc_result: string | null }>[] = [
  {
    key: "batch",
    header: "Batch",
    render: (row) => <span className="font-normal">{row.batch_code}</span>,
  },
  {
    key: "units",
    header: "Units",
    render: (row) => (
      <span className="tabular-nums">
        {row.units_completed} / {row.target_quantity}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.qc_result ?? row.status} />,
  },
  {
    key: "submitted",
    header: "Submitted",
    render: (row) => <span className="text-xs">{formatDateTime(row.submitted_at)}</span>,
  },
];

export function WorkerDashboard() {
  const today = todayDateOnly();
  const [clockOutOpen, setClockOutOpen] = useState(false);
  const [breakMinutes, setBreakMinutes] = useState("0");

  const shiftQuery = useWorkerShift(today);
  const tasksQuery = useWorkerTasks({ page_size: 5, status: "assigned" });
  const submissionsQuery = useWorkerSubmissions({ page_size: 5 });
  const attendanceQuery = useMyAttendance({
    page_size: 1,
    include_summary: true,
  });

  const clockIn = useClockIn();
  const clockOut = useClockOut();

  const shift = shiftQuery.data;
  const isClockedIn = shift?.clocked_in ?? false;
  const elapsedMinutes = shift?.elapsed_minutes ?? 0;
  const totalHours = attendanceQuery.data?.summary?.total_hours ?? 0;

  function handleClockIn() {
    clockIn.mutate(undefined, {
      onSuccess: () => toast.success("Clocked in"),
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  function handleClockOut() {
    const minutes = parseInt(breakMinutes, 10) || 0;
    clockOut.mutate(
      { break_minutes: minutes },
      {
        onSuccess: () => {
          toast.success("Clocked out");
          setClockOutOpen(false);
          setBreakMinutes("0");
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My dashboard"
        description="Your shift, assigned tasks, hours, and output submissions."
        actions={
          <div className="flex items-center gap-2">
            {isClockedIn ? (
              <Button variant="secondary" onClick={() => setClockOutOpen(true)}>
                <Clock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Clock out
              </Button>
            ) : (
              <Button onClick={handleClockIn} loading={clockIn.isPending}>
                <Clock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Clock in
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Shift status"
          value={isClockedIn ? "Clocked in" : "Not clocked in"}
          hint={shift?.shift ? formatShift(shift.shift) : "No shift assigned"}
          icon={Clock}
          loading={shiftQuery.isLoading}
        />
        <StatCard
          label="Elapsed time"
          value={isClockedIn ? formatElapsed(elapsedMinutes) : "—"}
          hint={
            shift?.clock_in
              ? `Since ${formatDateTime(shift.clock_in)}`
              : "Clock in to start tracking"
          }
          icon={Timer}
          loading={shiftQuery.isLoading}
        />
        <StatCard
          label="Assigned tasks"
          value={tasksQuery.data?.total ?? 0}
          hint="Active assignments on your line"
          icon={ClipboardList}
          loading={tasksQuery.isLoading}
        />
        <StatCard
          label="Hours this week"
          value={`${totalHours.toFixed(1)}h`}
          hint="Total logged hours"
          icon={FileText}
          loading={attendanceQuery.isLoading}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-normal text-[#1A1A1A]">Today&apos;s tasks</h2>
              <p className="mt-1 text-xs text-[#666157]">Assignments on your line</p>
            </div>
            <Link
              href="/worker/tasks"
              className="text-sm text-[#1A1A1A] underline underline-offset-4"
            >
              View all
            </Link>
          </div>
          <div className="mt-4">
            <DataTable
              columns={taskColumns}
              rows={tasksQuery.data?.items ?? []}
              rowKey={(row) => row.id}
              loading={tasksQuery.isLoading}
              error={tasksQuery.error}
              onRetry={() => void tasksQuery.refetch()}
              emptyTitle="No tasks assigned"
              emptyDescription="Your supervisor will assign production work to you."
              caption="Assigned tasks"
            />
          </div>
        </section>

        <section className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-normal text-[#1A1A1A]">Recent submissions</h2>
              <p className="mt-1 text-xs text-[#666157]">Your output log status</p>
            </div>
            <Link
              href="/worker/output"
              className="text-sm text-[#1A1A1A] underline underline-offset-4"
            >
              View all
            </Link>
          </div>
          <div className="mt-4">
            <DataTable
              columns={submissionColumns}
              rows={submissionsQuery.data?.items ?? []}
              rowKey={(row) => row.id}
              loading={submissionsQuery.isLoading}
              error={submissionsQuery.error}
              onRetry={() => void submissionsQuery.refetch()}
              emptyTitle="No submissions yet"
              emptyDescription="Submit your first output log to see it here."
              caption="Recent submissions"
            />
          </div>
        </section>
      </div>

      <Modal
        open={clockOutOpen}
        onClose={() => !clockOut.isPending && setClockOutOpen(false)}
        title="Clock out"
        description="Record your break duration before clocking out."
        dismissible={!clockOut.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setClockOutOpen(false)}
              disabled={clockOut.isPending}
            >
              Cancel
            </Button>
            <Button onClick={handleClockOut} loading={clockOut.isPending}>
              Clock out
            </Button>
          </>
        }
      >
        <FormField label="Break duration (minutes)" htmlFor="break-minutes">
          <Input
            id="break-minutes"
            type="number"
            min={0}
            max={480}
            value={breakMinutes}
            onChange={(event) => setBreakMinutes(event.target.value)}
          />
        </FormField>
      </Modal>
    </div>
  );
}
