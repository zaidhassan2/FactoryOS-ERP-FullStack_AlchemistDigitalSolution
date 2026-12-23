"use client";

import { toast } from "sonner";
import { useWorkerTasks, useCompleteTask } from "@/hooks/useWorker";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { FilterBar } from "@/components/ui/FilterBar";
import { formatDateTime } from "@/lib/utils";
import { getErrorMessage } from "@/lib/api-error";
import { useUrlParams } from "@/hooks/useUrlParams";
import type { ProductionAssignmentWithRelations, AssignmentStatus } from "@/types/domain";

const columns: DataTableColumn<ProductionAssignmentWithRelations>[] = [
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
    key: "sku",
    header: "SKU",
    render: (row) => (
      <div>
        <p>{row.sku_name}</p>
        <p className="text-xs text-[#666157]">{row.sku_unit}</p>
      </div>
    ),
  },
  {
    key: "target",
    header: "Unit target",
    render: (row) => <span className="tabular-nums">{row.unit_target}</span>,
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

function TaskActions({ row }: { row: ProductionAssignmentWithRelations }) {
  const complete = useCompleteTask();
  if (row.status !== "assigned") return null;
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={() =>
        complete.mutate(row.id, {
          onSuccess: () => toast.success("Task marked as done"),
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
      loading={complete.isPending}
    >
      Mark done
    </Button>
  );
}

const actionColumn: DataTableColumn<ProductionAssignmentWithRelations> = {
  key: "actions",
  header: "Actions",
  align: "right",
  render: (row) => <TaskActions row={row} />,
};

export function WorkerTasksPage() {
  const { searchParams, setParams, replaceAll } = useUrlParams();
  const statusParam = searchParams.get("status");
  const status: AssignmentStatus | "" =
    statusParam === null
      ? "assigned"
      : statusParam === "all"
        ? ""
        : ["assigned", "done", "cancelled"].includes(statusParam)
          ? (statusParam as AssignmentStatus)
          : "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const query = useWorkerTasks({
    page,
    page_size: 20,
    status: status || undefined,
  });
  const columnsWithActions = [...columns, actionColumn];

  return (
    <div className="space-y-6">
      <PageHeader title="My tasks" description="Production assignments on your line." />
      <FilterBar activeFilterCount={status ? 1 : 0} onReset={() => replaceAll({})}>
        <Select
          hideLabel
          label="Filter by status"
          id="task-status"
          value={status}
          onChange={(event) =>
            setParams({ status: event.target.value === "" ? "all" : event.target.value })
          }
          options={[
            { value: "", label: "All statuses" },
            { value: "assigned", label: "Assigned" },
            { value: "done", label: "Done" },
            { value: "cancelled", label: "Cancelled" },
          ]}
        />
      </FilterBar>
      <DataTable
        columns={columnsWithActions}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        emptyTitle="No tasks found"
        emptyDescription="Your supervisor will assign production work to you."
        caption="My tasks"
      />
      <Pagination
        page={page}
        totalPages={query.data?.total_pages ?? 0}
        total={query.data?.total ?? 0}
        pageSize={20}
        onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
      />
    </div>
  );
}
