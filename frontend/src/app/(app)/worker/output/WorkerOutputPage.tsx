"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useUrlParams } from "@/hooks/useUrlParams";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useWorkerTasks, useWorkerSubmissions, useCreateWorkLog } from "@/hooks/useWorker";
import { useOrders } from "@/hooks/useOrders";
import { addDaysDateOnly, todayDateOnly } from "@/lib/dates";
import {
  createWorkLogFormSchema,
  type CreateWorkLogFormValues,
  type CreateWorkLogPayload,
} from "@/lib/validation/worker";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input, Textarea, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime } from "@/lib/utils";
import type { WorkLogWithRelations } from "@/types/domain";

const columns: DataTableColumn<WorkLogWithRelations & { qc_result: string | null }>[] = [
  {
    key: "batch",
    header: "Batch",
    render: (row) => (
      <div>
        <p className="font-normal">{row.batch_code}</p>
        <p className="text-xs text-[#666157]">{row.order_number}</p>
      </div>
    ),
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
    key: "hours",
    header: "Hours",
    render: (row) => <span className="tabular-nums">{row.hours_worked}h</span>,
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.qc_result ?? row.status} />,
  },
  {
    key: "rejection",
    header: "Rejection reason",
    render: (row) =>
      row.rejection_reason ? (
        <span className="text-xs text-[#C2331A]">{row.rejection_reason}</span>
      ) : (
        <span className="text-xs text-[#666157]">—</span>
      ),
  },
  {
    key: "submitted",
    header: "Submitted",
    render: (row) => <span className="text-xs">{formatDateTime(row.submitted_at)}</span>,
  },
];

export function WorkerOutputPage() {
  const today = todayDateOnly();
  const { searchParams, setParams } = useUrlParams();
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const [formOpen, setFormOpen] = useState(false);

  const submissionsQuery = useWorkerSubmissions({ page, page_size: 20 });
  const tasksQuery = useWorkerTasks({ page_size: 100, status: "assigned" });
  const ordersQuery = useOrders({ page_size: 100 });
  const createWorkLog = useCreateWorkLog();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateWorkLogFormValues>({
    resolver: zodResolver(createWorkLogFormSchema),
    defaultValues: {
      production_order_id: "",
      sku_id: "",
      batch_code: "",
      units_completed: "0",
      hours_worked: "",
      work_date: today,
      notes: "",
    },
  });

  const selectedOrderId = watch("production_order_id");
  const selectedOrder = ordersQuery.data?.items.find((order) => order.id === selectedOrderId);
  const selectedAssignment = tasksQuery.data?.items.find(
    (task) => task.production_order_id === selectedOrderId,
  );

  const assignedOrders = tasksQuery.data?.items.map((task) => task.production_order_id) ?? [];
  const availableOrders = (ordersQuery.data?.items ?? []).filter(
    (order) =>
      assignedOrders.includes(order.id) &&
      order.status !== "completed" &&
      order.status !== "cancelled",
  );

  function onOrderChange(orderId: string) {
    const order = ordersQuery.data?.items.find((item) => item.id === orderId);
    if (order) {
      setValue("sku_id", order.sku_id);
      setValue("batch_code", order.batch_code);
      setError("sku_id", {});
      setError("batch_code", {});
    }
  }

  function onSubmit(values: CreateWorkLogFormValues) {
    const payload: CreateWorkLogPayload = {
      production_order_id: values.production_order_id,
      sku_id: values.sku_id,
      batch_code: values.batch_code,
      units_completed: Number(values.units_completed),
      hours_worked: Number(values.hours_worked),
      work_date: values.work_date || undefined,
      notes: values.notes || undefined,
    };
    createWorkLog.mutate(payload, {
      onSuccess: () => {
        toast.success("Output submitted for review");
        setFormOpen(false);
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
        title="Submit output"
        description="Log your production output for supervisor review."
        actions={<Button onClick={() => setFormOpen(true)}>New submission</Button>}
      />

      <DataTable
        columns={columns}
        rows={submissionsQuery.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={submissionsQuery.isLoading}
        error={submissionsQuery.error}
        onRetry={() => void submissionsQuery.refetch()}
        emptyTitle="No submissions yet"
        emptyDescription="Submit your first output log to see it here."
        caption="My submissions"
      />
      <Pagination
        page={page}
        totalPages={submissionsQuery.data?.total_pages ?? 0}
        total={submissionsQuery.data?.total ?? 0}
        pageSize={20}
        onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
      />

      <Modal
        open={formOpen}
        onClose={() => !createWorkLog.isPending && setFormOpen(false)}
        title="Submit output"
        description="Log units completed for an assigned production order."
        dismissible={!createWorkLog.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={createWorkLog.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" form="work-log-form" loading={createWorkLog.isPending}>
              Submit output
            </Button>
          </>
        }
      >
        <form id="work-log-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            label="Production order"
            htmlFor="order"
            error={errors.production_order_id?.message}
            required
          >
            <Select
              id="order"
              {...register("production_order_id")}
              invalid={Boolean(errors.production_order_id)}
              options={availableOrders.map((order) => ({
                value: order.id,
                label: `${order.order_number} · ${order.batch_code}`,
              }))}
              placeholder="Choose an order"
              onChange={(event) => {
                register("production_order_id").onChange(event);
                onOrderChange(event.target.value);
              }}
            />
          </FormField>

          {selectedOrder && (
            <>
              <FormField label="SKU" htmlFor="sku" error={errors.sku_id?.message} required>
                <Select
                  id="sku"
                  {...register("sku_id")}
                  invalid={Boolean(errors.sku_id)}
                  options={[
                    {
                      value: selectedOrder.sku_id,
                      label: `${selectedOrder.sku.name} (${selectedOrder.sku.code})`,
                    },
                  ]}
                  disabled
                />
              </FormField>
              <FormField
                label="Batch code"
                htmlFor="batch"
                error={errors.batch_code?.message}
                required
              >
                <Input
                  id="batch"
                  {...register("batch_code")}
                  invalid={Boolean(errors.batch_code)}
                  disabled
                />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Assignment target" htmlFor="target">
                  <Input
                    id="target"
                    type="number"
                    value={selectedAssignment?.unit_target ?? ""}
                    disabled
                    readOnly
                  />
                </FormField>
                <FormField
                  label="Units completed"
                  htmlFor="units"
                  error={errors.units_completed?.message}
                  required
                >
                  <Input
                    id="units"
                    type="number"
                    min={1}
                    {...register("units_completed")}
                    invalid={Boolean(errors.units_completed)}
                  />
                </FormField>
              </div>
              <FormField
                label="Hours worked"
                htmlFor="hours"
                error={errors.hours_worked?.message}
                required
              >
                <Input
                  id="hours"
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  {...register("hours_worked")}
                  invalid={Boolean(errors.hours_worked)}
                  placeholder="Enter hours worked"
                />
              </FormField>
              <FormField label="Work date" htmlFor="work-date" error={errors.work_date?.message}>
                <Input
                  id="work-date"
                  type="date"
                  min={addDaysDateOnly(today, -3)}
                  max={today}
                  {...register("work_date")}
                  invalid={Boolean(errors.work_date)}
                />
              </FormField>
              <FormField label="Notes" htmlFor="notes" error={errors.notes?.message}>
                <Textarea
                  id="notes"
                  rows={3}
                  {...register("notes")}
                  invalid={Boolean(errors.notes)}
                  aria-describedby={formFieldDescribedBy("notes", errors.notes?.message)}
                  placeholder="Optional notes about this output"
                />
              </FormField>
            </>
          )}
        </form>
      </Modal>
    </div>
  );
}
