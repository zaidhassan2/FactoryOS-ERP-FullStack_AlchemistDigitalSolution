"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useUrlParams } from "@/hooks/useUrlParams";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  useWorkerShift,
  useMyAttendance,
  useClockIn,
  useClockOut,
  useManualAttendance,
} from "@/hooks/useWorker";
import { addDaysDateOnly, todayDateOnly } from "@/lib/dates";
import {
  manualAttendanceFormSchema,
  type ManualAttendanceFormValues,
  type ManualAttendancePayload,
} from "@/lib/validation/worker";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input, Textarea, formFieldDescribedBy } from "@/components/ui/FormField";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatDateOnly, formatShift } from "@/lib/utils";
import type { AttendanceRecord } from "@/types/domain";

const columns: DataTableColumn<AttendanceRecord>[] = [
  {
    key: "date",
    header: "Date",
    render: (row) => <span className="font-normal">{formatDateOnly(row.work_date)}</span>,
  },
  {
    key: "clock_in",
    header: "Clock in",
    render: (row) => <span className="text-xs">{formatDateTime(row.clock_in)}</span>,
  },
  {
    key: "clock_out",
    header: "Clock out",
    render: (row) => (
      <span className="text-xs">{row.clock_out ? formatDateTime(row.clock_out) : "—"}</span>
    ),
  },
  {
    key: "break",
    header: "Break",
    render: (row) => <span className="tabular-nums">{row.break_minutes}m</span>,
  },
  {
    key: "source",
    header: "Source",
    render: (row) => <StatusBadge status={row.source} />,
  },
];

export function WorkerHoursPage() {
  const today = todayDateOnly();
  const { searchParams, setParams } = useUrlParams();
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const [manualOpen, setManualOpen] = useState(false);
  const [clockOutOpen, setClockOutOpen] = useState(false);
  const [breakMinutes, setBreakMinutes] = useState("0");

  const shiftQuery = useWorkerShift(today);
  const attendanceQuery = useMyAttendance({
    page,
    page_size: 20,
    include_summary: true,
  });
  const clockIn = useClockIn();
  const clockOut = useClockOut();
  const manual = useManualAttendance();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ManualAttendanceFormValues>({
    resolver: zodResolver(manualAttendanceFormSchema),
    defaultValues: {
      work_date: today,
      clock_in: "",
      clock_out: "",
      break_minutes: "0",
      notes: "",
    },
  });

  const shift = shiftQuery.data;
  const isClockedIn = shift?.clocked_in ?? false;
  const totalHours = attendanceQuery.data?.summary?.total_hours ?? 0;
  const totalBreak = attendanceQuery.data?.summary?.total_break_minutes ?? 0;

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

  function onManualSubmit(values: ManualAttendanceFormValues) {
    const payload: ManualAttendancePayload = {
      work_date: values.work_date,
      clock_in: new Date(values.clock_in).toISOString(),
      clock_out: new Date(values.clock_out).toISOString(),
      break_minutes: Number(values.break_minutes),
      notes: values.notes || undefined,
    };
    manual.mutate(payload, {
      onSuccess: () => {
        toast.success("Manual attendance logged");
        setManualOpen(false);
        reset();
      },
      onError: (error) => {
        if (!applyServerFieldErrors(error, setError as (field: string, message: string) => void)) {
          toast.error(getErrorMessage(error));
        }
      },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hours"
        description="Clock in and out, or log a manual shift. View your attendance history."
        actions={
          <div className="flex items-center gap-2">
            {isClockedIn ? (
              <Button variant="secondary" onClick={() => setClockOutOpen(true)}>
                Clock out
              </Button>
            ) : (
              <Button onClick={handleClockIn} loading={clockIn.isPending}>
                Clock in
              </Button>
            )}
            <Button variant="secondary" onClick={() => setManualOpen(true)}>
              Log manual shift
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
            Total hours
          </p>
          <p className="mt-3 text-3xl font-light tabular-nums text-[#1A1A1A]">
            {totalHours.toFixed(1)}h
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
            Total break
          </p>
          <p className="mt-3 text-3xl font-light tabular-nums text-[#1A1A1A]">{totalBreak}m</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
            Current shift
          </p>
          <p className="mt-3 text-3xl font-light text-[#1A1A1A]">
            {shift?.shift ? formatShift(shift.shift) : "—"}
          </p>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={attendanceQuery.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={attendanceQuery.isLoading}
        error={attendanceQuery.error}
        onRetry={() => void attendanceQuery.refetch()}
        emptyTitle="No attendance records"
        emptyDescription="Clock in to start tracking your hours."
        caption="Attendance history"
      />
      <Pagination
        page={page}
        totalPages={attendanceQuery.data?.total_pages ?? 0}
        total={attendanceQuery.data?.total ?? 0}
        pageSize={20}
        onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
      />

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

      <Modal
        open={manualOpen}
        onClose={() => !manual.isPending && setManualOpen(false)}
        title="Log manual shift"
        description="Record a shift that was not captured by the clock system."
        dismissible={!manual.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setManualOpen(false)}
              disabled={manual.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" form="manual-attendance-form" loading={manual.isPending}>
              Save shift
            </Button>
          </>
        }
      >
        <form
          id="manual-attendance-form"
          onSubmit={handleSubmit(onManualSubmit)}
          className="space-y-4"
        >
          <FormField
            label="Work date"
            htmlFor="manual-date"
            error={errors.work_date?.message}
            required
          >
            <Input
              id="manual-date"
              type="date"
              min={addDaysDateOnly(today, -7)}
              max={today}
              {...register("work_date")}
              invalid={Boolean(errors.work_date)}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Clock in"
              htmlFor="manual-clock-in"
              error={errors.clock_in?.message}
              required
            >
              <Input
                id="manual-clock-in"
                type="datetime-local"
                {...register("clock_in")}
                invalid={Boolean(errors.clock_in)}
              />
            </FormField>
            <FormField
              label="Clock out"
              htmlFor="manual-clock-out"
              error={errors.clock_out?.message}
              required
            >
              <Input
                id="manual-clock-out"
                type="datetime-local"
                {...register("clock_out")}
                invalid={Boolean(errors.clock_out)}
              />
            </FormField>
          </div>
          <FormField
            label="Break (minutes)"
            htmlFor="manual-break"
            error={errors.break_minutes?.message}
            required
          >
            <Input
              id="manual-break"
              type="number"
              min={0}
              max={480}
              {...register("break_minutes")}
              invalid={Boolean(errors.break_minutes)}
            />
          </FormField>
          <FormField label="Notes" htmlFor="manual-notes" error={errors.notes?.message}>
            <Textarea
              id="manual-notes"
              rows={3}
              {...register("notes")}
              invalid={Boolean(errors.notes)}
              aria-describedby={formFieldDescribedBy("manual-notes", errors.notes?.message)}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
