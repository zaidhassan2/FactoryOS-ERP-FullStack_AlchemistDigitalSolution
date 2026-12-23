"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  useInventoryMaterialRequests,
  useReceivingQueue,
  useApproveMaterialRequest,
  useRejectMaterialRequest,
  useIssueMaterialRequest,
  useReceiveFinishedGoods,
} from "@/hooks/useInventory";
import {
  materialRequestRejectSchema,
  receiveFinishedGoodsFormSchema,
  type ReceiveFinishedGoodsFormValues,
  type ReceiveFinishedGoodsPayload,
} from "@/lib/validation/inventory";
import { useUrlParams } from "@/hooks/useUrlParams";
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
import { Tabs } from "@/components/ui/Tabs";
import { FilterBar } from "@/components/ui/FilterBar";
import { formatDateTime } from "@/lib/utils";
import type { MaterialRequestWithRelations, MaterialRequestStatus } from "@/types/domain";
import type { ReceivingQueueItem } from "@/types/api";

const materialColumns: DataTableColumn<MaterialRequestWithRelations>[] = [
  {
    key: "item",
    header: "Material",
    render: (row) => (
      <div>
        <p>{row.item_name}</p>
        <p className="text-xs text-[#666157]">{row.item_code}</p>
      </div>
    ),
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
    key: "quantity",
    header: "Quantity",
    render: (row) => (
      <span className="tabular-nums">
        {row.quantity_issued || row.quantity_requested} requested
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <StatusBadge status={row.status} />,
  },
  {
    key: "created",
    header: "Created",
    render: (row) => <span className="text-xs">{formatDateTime(row.created_at)}</span>,
  },
];

const receivingColumns: DataTableColumn<ReceivingQueueItem>[] = [
  {
    key: "batch",
    header: "Batch",
    render: (row) => (
      <div>
        <p className="font-normal">{row.batch_code}</p>
        <p className="text-xs text-[#666157]">{row.sku_name}</p>
      </div>
    ),
  },
  {
    key: "units",
    header: "Passed units",
    render: (row) => <span className="tabular-nums">{row.passed_units}</span>,
  },
  {
    key: "inspector",
    header: "Inspector",
    render: (row) => <span className="font-normal">{row.inspector_name}</span>,
  },
  {
    key: "inspected",
    header: "Inspected",
    render: (row) => <span className="text-xs">{formatDateTime(row.inspected_at)}</span>,
  },
];

function MaterialRequestActions({ row }: { row: MaterialRequestWithRelations }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const approve = useApproveMaterialRequest();
  const reject = useRejectMaterialRequest();
  const issue = useIssueMaterialRequest();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<{ reason: string; quantity_issued?: string }>({
    resolver: zodResolver(materialRequestRejectSchema),
    defaultValues: { reason: "", quantity_issued: "" },
  });

  if (row.status === "issued" || row.status === "rejected") return null;

  function handleApprove() {
    approve.mutate(row.id, {
      onSuccess: () => toast.success("Request approved"),
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  function handleReject(values: { reason: string }) {
    reject.mutate(
      { id: row.id, payload: { reason: values.reason } },
      {
        onSuccess: () => {
          toast.success("Request rejected");
          setRejectOpen(false);
          reset();
        },
        onError: (error) => {
          if (
            !applyServerFieldErrors(error, setError as (field: string, message: string) => void)
          ) {
            toast.error(getErrorMessage(error));
          }
        },
      },
    );
  }

  function handleIssue(values: { quantity_issued?: string }) {
    const payload = {
      quantity_issued: values.quantity_issued ? Number(values.quantity_issued) : undefined,
    };
    issue.mutate(
      { id: row.id, payload },
      {
        onSuccess: () => {
          toast.success("Material issued");
          setIssueOpen(false);
          reset();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {row.status === "requested" && (
        <>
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
            onClick={handleApprove}
            loading={approve.isPending}
            disabled={reject.isPending}
          >
            Approve
          </Button>
        </>
      )}
      {row.status === "approved" && (
        <Button size="sm" onClick={() => setIssueOpen(true)} loading={issue.isPending}>
          Issue
        </Button>
      )}
      <Modal
        open={rejectOpen}
        onClose={() => !reject.isPending && setRejectOpen(false)}
        title="Reject request"
        description={`Reject material request for ${row.item_name}.`}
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
              Reject
            </Button>
          </>
        }
      >
        <form id={`reject-${row.id}`} onSubmit={handleSubmit(handleReject)}>
          <FormField
            label="Reason"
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
      <Modal
        open={issueOpen}
        onClose={() => !issue.isPending && setIssueOpen(false)}
        title="Issue material"
        description={`Issue ${row.item_name} for order ${row.order_number}.`}
        dismissible={!issue.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setIssueOpen(false)}
              disabled={issue.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" form={`issue-${row.id}`} loading={issue.isPending}>
              Issue
            </Button>
          </>
        }
      >
        <form id={`issue-${row.id}`} onSubmit={handleSubmit(handleIssue)}>
          <FormField
            label="Quantity to issue"
            htmlFor={`qty-${row.id}`}
            error={errors.quantity_issued?.message}
          >
            <Input
              id={`qty-${row.id}`}
              type="number"
              min={1}
              max={row.quantity_requested}
              {...register("quantity_issued")}
              invalid={Boolean(errors.quantity_issued)}
              placeholder={`Default: ${row.quantity_requested}`}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

const materialActionColumn: DataTableColumn<MaterialRequestWithRelations> = {
  key: "actions",
  header: "Actions",
  align: "right",
  render: (row) => <MaterialRequestActions row={row} />,
};

function ReceiveFinishedButton({ item }: { item: ReceivingQueueItem }) {
  const [open, setOpen] = useState(false);
  const receive = useReceiveFinishedGoods();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ReceiveFinishedGoodsFormValues>({
    resolver: zodResolver(receiveFinishedGoodsFormSchema),
    defaultValues: {
      qc_inspection_id: item.qc_inspection_id,
      quantity_received: String(item.passed_units),
      location: "",
      notes: "",
    },
  });
  function onSubmit(values: ReceiveFinishedGoodsFormValues) {
    const payload: ReceiveFinishedGoodsPayload = {
      qc_inspection_id: values.qc_inspection_id,
      quantity_received: values.quantity_received ? Number(values.quantity_received) : undefined,
      location: values.location || undefined,
      notes: values.notes || undefined,
    };
    receive.mutate(payload, {
      onSuccess: () => {
        toast.success("Finished goods received");
        setOpen(false);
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
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        Receive
      </Button>
      <Modal
        open={open}
        onClose={() => !receive.isPending && setOpen(false)}
        title="Receive finished goods"
        description={`Receive ${item.passed_units} units of ${item.sku_name}.`}
        dismissible={!receive.isPending}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={receive.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={`receive-fg-${item.qc_inspection_id}`}
              loading={receive.isPending}
            >
              Receive
            </Button>
          </>
        }
      >
        <form
          id={`receive-fg-${item.qc_inspection_id}`}
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
        >
          <FormField
            label="Quantity received"
            htmlFor={`qty-fg-${item.qc_inspection_id}`}
            error={errors.quantity_received?.message}
          >
            <Input
              id={`qty-fg-${item.qc_inspection_id}`}
              type="number"
              min={1}
              {...register("quantity_received")}
              invalid={Boolean(errors.quantity_received)}
            />
          </FormField>
          <FormField
            label="Location"
            htmlFor={`loc-${item.qc_inspection_id}`}
            error={errors.location?.message}
          >
            <Input
              id={`loc-${item.qc_inspection_id}`}
              {...register("location")}
              invalid={Boolean(errors.location)}
              placeholder="Finished Goods Store"
            />
          </FormField>
          <FormField
            label="Notes"
            htmlFor={`notes-fg-${item.qc_inspection_id}`}
            error={errors.notes?.message}
          >
            <Textarea
              id={`notes-fg-${item.qc_inspection_id}`}
              rows={3}
              {...register("notes")}
              invalid={Boolean(errors.notes)}
              aria-describedby={formFieldDescribedBy(
                `notes-fg-${item.qc_inspection_id}`,
                errors.notes?.message,
              )}
            />
          </FormField>
        </form>
      </Modal>
    </>
  );
}

const receivingActionColumn: DataTableColumn<ReceivingQueueItem> = {
  key: "actions",
  header: "Actions",
  align: "right",
  render: (row) => <ReceiveFinishedButton item={row} />,
};

export function InventoryRequestsPage() {
  const { searchParams, setParams } = useUrlParams();
  const tab: "materials" | "receiving" =
    searchParams.get("tab") === "receiving" ? "receiving" : "materials";
  const statusParam = searchParams.get("status") ?? "";
  const materialStatus: MaterialRequestStatus | "" = [
    "requested",
    "approved",
    "issued",
    "rejected",
  ].includes(statusParam)
    ? (statusParam as MaterialRequestStatus)
    : "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  const materials = useInventoryMaterialRequests({
    page: tab === "materials" ? page : 1,
    page_size: 20,
    status: materialStatus || undefined,
  });
  const receiving = useReceivingQueue({
    page: tab === "receiving" ? page : 1,
    page_size: 20,
  });

  const materialColumnsWithActions = [...materialColumns, materialActionColumn];
  const receivingColumnsWithActions = [...receivingColumns, receivingActionColumn];

  return (
    <div className="space-y-6">
      <PageHeader title="Requests" description="Material requests and finished goods receiving." />
      <Tabs
        tabs={[
          { key: "materials", label: "Material requests" },
          { key: "receiving", label: "Receive finished goods" },
        ]}
        activeKey={tab}
        onChange={(key) => setParams({ tab: key === "materials" ? undefined : key })}
        ariaLabel="Request types"
        variant="pill"
      />
      {tab === "materials" ? (
        <>
          <FilterBar
            activeFilterCount={materialStatus ? 1 : 0}
            onReset={() => setParams({ status: undefined })}
          >
            <Select
              hideLabel
              label="Status"
              id="material-status"
              value={materialStatus}
              onChange={(event) => setParams({ status: event.target.value || undefined })}
              options={[
                { value: "", label: "All statuses" },
                { value: "requested", label: "Requested" },
                { value: "approved", label: "Approved" },
                { value: "issued", label: "Issued" },
                { value: "rejected", label: "Rejected" },
              ]}
            />
          </FilterBar>
          <DataTable
            columns={materialColumnsWithActions}
            rows={materials.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={materials.isLoading}
            error={materials.error}
            onRetry={() => void materials.refetch()}
            emptyTitle="No material requests"
            emptyDescription="Material requests from supervisors will appear here."
            caption="Material requests"
          />
          <Pagination
            page={page}
            totalPages={materials.data?.total_pages ?? 0}
            total={materials.data?.total ?? 0}
            pageSize={20}
            onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
          />
        </>
      ) : (
        <>
          <DataTable
            columns={receivingColumnsWithActions}
            rows={receiving.data?.items ?? []}
            rowKey={(row) => row.qc_inspection_id}
            loading={receiving.isLoading}
            error={receiving.error}
            onRetry={() => void receiving.refetch()}
            emptyTitle="No batches pending receipt"
            emptyDescription="QC-passed inspections will appear here for stock receipt."
            caption="Receiving queue"
          />
          <Pagination
            page={page}
            totalPages={receiving.data?.total_pages ?? 0}
            total={receiving.data?.total ?? 0}
            pageSize={20}
            onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
          />
        </>
      )}
    </div>
  );
}
