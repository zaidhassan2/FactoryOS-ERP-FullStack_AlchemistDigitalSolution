"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useSession } from "@/hooks/useAuth";
import {
  useSupervisorLines,
  useAssignments,
  useLineTeam,
  useCreateAssignment,
} from "@/hooks/useSupervisor";
import { useOrders } from "@/hooks/useOrders";
import { useUrlParams } from "@/hooks/useUrlParams";
import { todayDateOnly } from "@/lib/dates";
import {
  createAssignmentFormSchema,
  type CreateAssignmentFormValues,
  type CreateAssignmentPayload,
} from "@/lib/validation/supervisor";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input, formFieldDescribedBy, Textarea } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/lib/utils";
import type { ProductionAssignmentWithRelations } from "@/types/domain";

const columns: DataTableColumn<ProductionAssignmentWithRelations>[] = [
  {
    key: "worker",
    header: "Worker",
    render: (row) => <span className="font-normal">{row.worker_name}</span>,
  },
  {
    key: "order",
    header: "Order",
    render: (row) => (
      <div>
        <p>{row.order_number}</p>
        <p className="text-xs text-[#666157]">{row.batch_code}</p>
      </div>
    ),
  },
  {
    key: "target",
    header: "Unit target",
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
  {
    key: "assigned",
    header: "Assigned",
    render: (row) => <span className="text-xs">{formatDateTime(row.assigned_at)}</span>,
  },
];

export function SupervisorAssignmentsPage() {
  const user = useSession().data;
  const linesQuery = useSupervisorLines();
  const lineId = user?.line_id ?? linesQuery.data?.items[0]?.id ?? "";
  const { searchParams, setParams } = useUrlParams();
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const [open, setOpen] = useState(false);
  const assignments = useAssignments({ page, page_size: 20 });
  const team = useLineTeam(lineId, todayDateOnly(), undefined, {
    enabled: Boolean(lineId),
  });
  const orders = useOrders({ page_size: 100, line_id: lineId || undefined });
  const create = useCreateAssignment();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateAssignmentFormValues>({
    resolver: zodResolver(createAssignmentFormSchema),
    defaultValues: {
      production_order_id: "",
      worker_id: "",
      unit_target: "1",
      notes: "",
    },
  });
  const workers = team.data?.items.filter((item) => item.role === "worker") ?? [];
  const orderOptions = (orders.data?.items ?? [])
    .filter((order) => order.status === "pending" || order.status === "in_progress")
    .map((order) => ({
      value: order.id,
      label: `${order.order_number} · ${order.batch_code}`,
    }));

  function onSubmit(values: CreateAssignmentFormValues) {
    create.mutate(
      {
        ...values,
        unit_target: Number(values.unit_target),
      } as CreateAssignmentPayload,
      {
        onSuccess: () => {
          toast.success("Assignment created");
          setOpen(false);
          reset();
        },
        onError: (error) => {
          if (!applyServerFieldErrors(error, setError as (field: string, message: string) => void))
            toast.error(getErrorMessage(error));
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        description="Assign order quantities to workers on your line."
        actions={<Button onClick={() => setOpen(true)}>New assignment</Button>}
      />
      <DataTable
        columns={columns}
        rows={assignments.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={assignments.isLoading}
        error={assignments.error}
        onRetry={() => void assignments.refetch()}
        emptyTitle="No assignments yet"
        emptyDescription="Create an assignment to give a worker a unit target."
        caption="Production assignments"
      />
      <Pagination
        page={page}
        totalPages={assignments.data?.total_pages ?? 0}
        total={assignments.data?.total ?? 0}
        pageSize={20}
        onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
      />
      <Modal
        open={open}
        onClose={() => !create.isPending && setOpen(false)}
        title="Create assignment"
        description="The worker will see this target in their task list."
        dismissible={!create.isPending}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" form="assignment-form" loading={create.isPending}>
              Create assignment
            </Button>
          </>
        }
      >
        <form id="assignment-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            label="Production order"
            htmlFor="assignment-order"
            error={errors.production_order_id?.message}
            required
          >
            <Select
              id="assignment-order"
              {...register("production_order_id")}
              invalid={Boolean(errors.production_order_id)}
              options={orderOptions}
              placeholder="Choose an order"
            />
          </FormField>
          <FormField
            label="Worker"
            htmlFor="assignment-worker"
            error={errors.worker_id?.message}
            required
          >
            <Select
              id="assignment-worker"
              {...register("worker_id")}
              invalid={Boolean(errors.worker_id)}
              options={workers.map((worker) => ({
                value: worker.user_id,
                label: worker.full_name,
              }))}
              placeholder="Choose a worker"
            />
          </FormField>
          <FormField
            label="Unit target"
            htmlFor="assignment-target"
            error={errors.unit_target?.message}
            required
          >
            <Input
              id="assignment-target"
              type="number"
              min={1}
              step={1}
              {...register("unit_target")}
              invalid={Boolean(errors.unit_target)}
            />
          </FormField>
          <FormField label="Notes" htmlFor="assignment-notes" error={errors.notes?.message}>
            <Textarea
              id="assignment-notes"
              rows={3}
              {...register("notes")}
              invalid={Boolean(errors.notes)}
              aria-describedby={formFieldDescribedBy("assignment-notes", errors.notes?.message)}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
