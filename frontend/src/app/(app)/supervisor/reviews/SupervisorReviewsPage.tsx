"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useSession } from "@/hooks/useAuth";
import { useReviewQueue, useApproveWorkLog, useRejectWorkLog } from "@/hooks/useSupervisor";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useUrlParams } from "@/hooks/useUrlParams";
import { reviewWorkLogRejectSchema } from "@/lib/validation/supervisor";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Input, Textarea, FormField } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FilterBar } from "@/components/ui/FilterBar";
import { formatDateTime } from "@/lib/utils";
import { canReviewWorkLog } from "@/lib/status";
import type { WorkLogWithRelations, WorkLogStatus } from "@/types/domain";

function ReviewActions({ row }: { row: WorkLogWithRelations }) {
  const session = useSession();
  const [rejectOpen, setRejectOpen] = useState(false);
  const approve = useApproveWorkLog();
  const reject = useRejectWorkLog();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<{ reason: string }>({
    resolver: zodResolver(reviewWorkLogRejectSchema),
    defaultValues: { reason: "" },
  });
  const role = session.data?.role;
  const allowed = role
    ? canReviewWorkLog(role, row.status, session.data?.id, row.worker_id)
    : false;
  if (!allowed) return null;
  function approveLog() {
    approve.mutate(row.id, {
      onSuccess: () => toast.success("Work log approved"),
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }
  function submitReject(values: { reason: string }) {
    reject.mutate(
      { id: row.id, payload: values },
      {
        onSuccess: () => {
          toast.success("Work log rejected");
          setRejectOpen(false);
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
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setRejectOpen(true)}
        disabled={approve.isPending || reject.isPending}
      >
        Reject
      </Button>
      <Button
        size="sm"
        onClick={approveLog}
        loading={approve.isPending}
        disabled={reject.isPending}
      >
        Approve
      </Button>
      <Modal
        open={rejectOpen}
        onClose={() => !reject.isPending && setRejectOpen(false)}
        title="Reject work log"
        description={`Reject output submitted by ${row.worker_name}.`}
        dismissible={!reject.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRejectOpen(false)}
              disabled={reject.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              type="submit"
              form={`reject-${row.id}`}
              loading={reject.isPending}
            >
              Reject log
            </Button>
          </>
        }
      >
        <form id={`reject-${row.id}`} onSubmit={handleSubmit(submitReject)}>
          <FormField
            label="Rejection reason"
            htmlFor={`reason-${row.id}`}
            error={errors.reason?.message}
            required
          >
            <Textarea
              id={`reason-${row.id}`}
              rows={3}
              {...register("reason")}
              invalid={Boolean(errors.reason)}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

const baseColumns: DataTableColumn<WorkLogWithRelations>[] = [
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
    key: "output",
    header: "Output",
    render: (row) => (
      <span className="tabular-nums">
        {row.units_completed} / {row.target_quantity} units · {row.hours_worked}h
      </span>
    ),
  },
  {
    key: "submitted",
    header: "Submitted",
    render: (row) => (
      <span className="whitespace-nowrap text-xs">{formatDateTime(row.submitted_at)}</span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.status} />,
  },
];
const actionColumn: DataTableColumn<WorkLogWithRelations> = {
  key: "actions",
  header: "Review",
  align: "right",
  render: (row) => <ReviewActions row={row} />,
};

export function SupervisorReviewsPage() {
  const { searchParams, setParams, replaceAll } = useUrlParams();
  const statusParam = searchParams.get("status");
  const status: WorkLogStatus | "" =
    statusParam === null
      ? "submitted"
      : statusParam === "all"
        ? ""
        : ["submitted", "approved", "rejected"].includes(statusParam)
          ? (statusParam as WorkLogStatus)
          : "";
  const batch = searchParams.get("batch") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const [batchInput, setBatchInput] = useState(batch);
  const debouncedBatch = useDebouncedValue(batchInput, 300);

  useEffect(() => {
    setBatchInput(batch);
  }, [batch]);

  useEffect(() => {
    const normalized = debouncedBatch.trim();
    if (normalized !== batch) setParams({ batch: normalized || undefined });
  }, [debouncedBatch, batch, setParams]);

  const query = useReviewQueue({
    page,
    page_size: 20,
    status: status || undefined,
    batch: batch || undefined,
  });
  const columns = [...baseColumns, actionColumn];

  function clearFilters() {
    setBatchInput("");
    replaceAll({});
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        description="Approve or reject submitted worker output. Rejections require a reason."
      />
      <FilterBar activeFilterCount={(status ? 1 : 0) + (batch ? 1 : 0)} onReset={clearFilters}>
        <FormField label="Search batch" htmlFor="review-batch">
          <Input
            id="review-batch"
            value={batchInput}
            onChange={(event) => setBatchInput(event.target.value)}
            placeholder="Batch code"
          />
        </FormField>
        <Select
          hideLabel
          label="Status"
          id="review-status"
          value={status}
          onChange={(event) =>
            setParams({ status: event.target.value === "" ? "all" : event.target.value })
          }
          options={[
            { value: "", label: "All statuses" },
            { value: "submitted", label: "Pending review" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
      </FilterBar>
      <DataTable
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        emptyTitle="No work logs found"
        emptyDescription="Submitted output for your line will appear here."
        caption="Work log review queue"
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
