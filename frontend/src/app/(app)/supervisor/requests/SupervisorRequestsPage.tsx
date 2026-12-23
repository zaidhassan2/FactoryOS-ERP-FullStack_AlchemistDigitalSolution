"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useSession } from "@/hooks/useAuth";
import {
  useSupervisorLines,
  useSupervisorMaterialRequests,
  useSupervisorLineIssues,
  useCreateMaterialRequest,
  useCreateLineIssue,
  useEscalateLineIssue,
  useResolveLineIssue,
} from "@/hooks/useSupervisor";
import { useOrders } from "@/hooks/useOrders";
import { useSkus } from "@/hooks/useOrganization";
import {
  createMaterialRequestFormSchema,
  createLineIssuePayloadSchema,
  resolveLineIssuePayloadSchema,
  escalateLineIssuePayloadSchema,
  type CreateMaterialRequestFormValues,
  type CreateMaterialRequestPayload,
  type CreateLineIssuePayload,
} from "@/lib/validation/supervisor";
import type { EscalateLineIssueRequest } from "@/types/api";
import { useUrlParams } from "@/hooks/useUrlParams";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input, formFieldDescribedBy, Textarea } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { formatDateTime } from "@/lib/utils";
import type { MaterialRequestWithRelations, LineIssueWithRelations } from "@/types/domain";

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
const issueColumns: DataTableColumn<LineIssueWithRelations>[] = [
  {
    key: "issue",
    header: "Issue",
    render: (row) => (
      <div>
        <p>{row.title || row.issue_type.replace(/_/g, " ")}</p>
        <p className="text-xs text-[#666157]">{row.line_name}</p>
      </div>
    ),
  },
  {
    key: "severity",
    header: "Severity",
    render: (row) => <StatusBadge status={row.severity} />,
  },
  {
    key: "status",
    header: "Status",
    render: (row) => (
      <div className="flex items-center gap-1.5">
        <StatusBadge status={row.status} />
        {row.escalated && <StatusBadge status="submitted" label="Escalated" />}
      </div>
    ),
  },
  {
    key: "reported",
    header: "Reported",
    render: (row) => <span className="text-xs">{formatDateTime(row.created_at)}</span>,
  },
];

function MaterialForm({ lineId }: { lineId: string }) {
  const [open, setOpen] = useState(false);
  const create = useCreateMaterialRequest();
  const orders = useOrders({ page_size: 100, line_id: lineId || undefined });
  const items = useSkus({ page_size: 100 });
  const inventoryItems = (items.data?.items ?? []).filter(() => true);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateMaterialRequestFormValues>({
    resolver: zodResolver(createMaterialRequestFormSchema),
    defaultValues: {
      production_order_id: "",
      inventory_item_id: "",
      quantity_requested: "1",
      notes: "",
    },
  });
  function onSubmit(values: CreateMaterialRequestFormValues) {
    create.mutate(
      {
        ...values,
        quantity_requested: Number(values.quantity_requested),
      } as CreateMaterialRequestPayload,
      {
        onSuccess: () => {
          toast.success("Material request submitted");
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
    <>
      <Button onClick={() => setOpen(true)}>Request material</Button>
      <Modal
        open={open}
        onClose={() => !create.isPending && setOpen(false)}
        title="Request material"
        description="Submit a request for inventory review."
        dismissible={!create.isPending}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" form="material-request-form" loading={create.isPending}>
              Submit request
            </Button>
          </>
        }
      >
        <form id="material-request-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            label="Production order"
            htmlFor="material-order"
            error={errors.production_order_id?.message}
            required
          >
            <Select
              id="material-order"
              {...register("production_order_id")}
              invalid={Boolean(errors.production_order_id)}
              options={(orders.data?.items ?? [])
                .filter((order) => order.status !== "completed" && order.status !== "cancelled")
                .map((order) => ({
                  value: order.id,
                  label: `${order.order_number} · ${order.batch_code}`,
                }))}
              placeholder="Choose an order"
            />
          </FormField>
          <FormField
            label="Inventory item"
            htmlFor="material-item"
            error={errors.inventory_item_id?.message}
            required
          >
            <Select
              id="material-item"
              {...register("inventory_item_id")}
              invalid={Boolean(errors.inventory_item_id)}
              options={inventoryItems.map((item) => ({
                value: item.id,
                label: `${item.name} (${item.code})`,
              }))}
              placeholder="Choose material"
            />
          </FormField>
          <FormField
            label="Quantity"
            htmlFor="material-quantity"
            error={errors.quantity_requested?.message}
            required
          >
            <Input
              id="material-quantity"
              type="number"
              min={1}
              step={1}
              {...register("quantity_requested")}
              invalid={Boolean(errors.quantity_requested)}
            />
          </FormField>
          <FormField label="Notes" htmlFor="material-notes" error={errors.notes?.message}>
            <Textarea
              id="material-notes"
              rows={3}
              {...register("notes")}
              invalid={Boolean(errors.notes)}
              aria-describedby={formFieldDescribedBy("material-notes", errors.notes?.message)}
            />
          </FormField>
        </form>
      </Modal>
    </>
  );
}

function IssueActions({ row }: { row: LineIssueWithRelations }) {
  const [resolveOpen, setResolveOpen] = useState(false);
  const [escalateOpen, setEscalateOpen] = useState(false);
  const escalate = useEscalateLineIssue();
  const resolve = useResolveLineIssue();
  const {
    register: registerResolve,
    handleSubmit: handleResolveSubmit,
    reset: resetResolve,
    setError: setResolveError,
    formState: { errors: resolveErrors },
  } = useForm<{ resolution_note: string }>({
    resolver: zodResolver(resolveLineIssuePayloadSchema),
    defaultValues: { resolution_note: "" },
  });
  const {
    register: registerEscalate,
    handleSubmit: handleEscalateSubmit,
    reset: resetEscalate,
    formState: { errors: escalateErrors },
  } = useForm<EscalateLineIssueRequest>({
    resolver: zodResolver(escalateLineIssuePayloadSchema),
    defaultValues: { note: "" },
  });
  if (row.status !== "open") return null;
  function submitResolve(values: { resolution_note: string }) {
    resolve.mutate(
      { id: row.id, payload: values },
      {
        onSuccess: () => {
          toast.success("Issue resolved");
          setResolveOpen(false);
          resetResolve();
        },
        onError: (error) => {
          if (
            !applyServerFieldErrors(
              error,
              setResolveError as (field: string, message: string) => void,
            )
          )
            toast.error(getErrorMessage(error));
        },
      },
    );
  }
  function submitEscalate(values: EscalateLineIssueRequest) {
    escalate.mutate(
      { id: row.id, payload: values },
      {
        onSuccess: () => {
          toast.success("Issue escalated");
          setEscalateOpen(false);
          resetEscalate();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setEscalateOpen(true)}
        disabled={row.escalated || escalate.isPending || resolve.isPending}
      >
        {row.escalated ? "Escalated" : "Escalate"}
      </Button>
      {row.escalated && <StatusBadge status="submitted" label="Escalated" />}
      <Button
        size="sm"
        onClick={() => setResolveOpen(true)}
        disabled={escalate.isPending || resolve.isPending}
      >
        Resolve
      </Button>
      <Modal
        open={resolveOpen}
        onClose={() => !resolve.isPending && setResolveOpen(false)}
        title="Resolve issue"
        description="Add a resolution note for the department record."
        dismissible={!resolve.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setResolveOpen(false)}
              disabled={resolve.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" form={`resolve-${row.id}`} loading={resolve.isPending}>
              Resolve
            </Button>
          </>
        }
      >
        <form id={`resolve-${row.id}`} onSubmit={handleResolveSubmit(submitResolve)}>
          <FormField
            label="Resolution note"
            htmlFor={`resolution-${row.id}`}
            error={resolveErrors.resolution_note?.message}
            required
          >
            <Textarea
              id={`resolution-${row.id}`}
              rows={4}
              {...registerResolve("resolution_note")}
              invalid={Boolean(resolveErrors.resolution_note)}
            />
          </FormField>
        </form>
      </Modal>
      <Modal
        open={escalateOpen}
        onClose={() => !escalate.isPending && setEscalateOpen(false)}
        title="Escalate issue"
        description="Notify the department head about this open issue."
        dismissible={!escalate.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setEscalateOpen(false)}
              disabled={escalate.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" form={`escalate-${row.id}`} loading={escalate.isPending}>
              Escalate
            </Button>
          </>
        }
      >
        <form
          id={`escalate-${row.id}`}
          onSubmit={handleEscalateSubmit(submitEscalate)}
          className="space-y-4"
        >
          <p className="text-sm text-[#666157]">
            This marks the issue as escalated for department review.
          </p>
          <FormField
            label="Escalation note"
            htmlFor={`escalate-note-${row.id}`}
            error={escalateErrors.note?.message}
            hint="Optional context for the department head."
          >
            <Textarea
              id={`escalate-note-${row.id}`}
              rows={3}
              maxLength={300}
              {...registerEscalate("note")}
              invalid={Boolean(escalateErrors.note)}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

function IssueForm({ lineId }: { lineId: string }) {
  const [open, setOpen] = useState(false);
  const create = useCreateLineIssue();
  const orders = useOrders({ page_size: 100, line_id: lineId || undefined });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateLineIssuePayload>({
    resolver: zodResolver(createLineIssuePayloadSchema),
    defaultValues: {
      production_order_id: "",
      issue_type: "downtime",
      severity: "medium",
      title: "",
      notes: "",
    },
  });
  function onSubmit(values: CreateLineIssuePayload) {
    create.mutate(
      { ...values, production_order_id: values.production_order_id || null },
      {
        onSuccess: () => {
          toast.success("Issue reported");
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
    <>
      <Button onClick={() => setOpen(true)}>Report issue</Button>
      <Modal
        open={open}
        onClose={() => !create.isPending && setOpen(false)}
        title="Report line issue"
        description="Flag downtime or a material shortage for review."
        dismissible={!create.isPending}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" form="line-issue-form" loading={create.isPending}>
              Report issue
            </Button>
          </>
        }
      >
        <form id="line-issue-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            label="Issue type"
            htmlFor="issue-type"
            error={errors.issue_type?.message}
            required
          >
            <Select
              id="issue-type"
              {...register("issue_type")}
              invalid={Boolean(errors.issue_type)}
              options={[
                { value: "downtime", label: "Downtime" },
                { value: "material_shortage", label: "Material shortage" },
              ]}
            />
          </FormField>
          <FormField
            label="Severity"
            htmlFor="issue-severity"
            error={errors.severity?.message}
            required
          >
            <Select
              id="issue-severity"
              {...register("severity")}
              invalid={Boolean(errors.severity)}
              options={[
                { value: "low", label: "Low" },
                { value: "medium", label: "Medium" },
                { value: "high", label: "High" },
                { value: "critical", label: "Critical" },
              ]}
            />
          </FormField>
          <FormField
            label="Related order"
            htmlFor="issue-order"
            error={errors.production_order_id?.message}
          >
            <Select
              id="issue-order"
              {...register("production_order_id")}
              invalid={Boolean(errors.production_order_id)}
              options={[
                { value: "", label: "No related order" },
                ...(orders.data?.items ?? []).map((order) => ({
                  value: order.id,
                  label: `${order.order_number} · ${order.batch_code}`,
                })),
              ]}
            />
          </FormField>
          <FormField label="Title" htmlFor="issue-title" error={errors.title?.message}>
            <Input id="issue-title" {...register("title")} invalid={Boolean(errors.title)} />
          </FormField>
          <FormField label="Notes" htmlFor="issue-notes" error={errors.notes?.message} required>
            <Textarea
              id="issue-notes"
              rows={4}
              {...register("notes")}
              invalid={Boolean(errors.notes)}
              aria-describedby={formFieldDescribedBy("issue-notes", errors.notes?.message)}
            />
          </FormField>
        </form>
      </Modal>
    </>
  );
}

export function SupervisorRequestsPage() {
  const user = useSession().data;
  const { searchParams, setParams } = useUrlParams();
  const tab: "materials" | "issues" = searchParams.get("tab") === "issues" ? "issues" : "materials";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const linesQuery = useSupervisorLines();
  const lineId = user?.line_id ?? linesQuery.data?.items[0]?.id ?? "";
  const materials = useSupervisorMaterialRequests({
    page: tab === "materials" ? page : 1,
    page_size: 20,
  });
  const issues = useSupervisorLineIssues({
    page: tab === "issues" ? page : 1,
    page_size: 20,
  });
  const materialActionColumns: DataTableColumn<MaterialRequestWithRelations>[] = [
    ...materialColumns,
    { key: "actions", header: "", render: () => null },
  ];
  const issueActionColumns: DataTableColumn<LineIssueWithRelations>[] = [
    ...issueColumns,
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => <IssueActions row={row} />,
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Requests"
        description="Track material requests and report or resolve line issues."
        actions={
          tab === "materials" ? <MaterialForm lineId={lineId} /> : <IssueForm lineId={lineId} />
        }
      />
      <Tabs
        tabs={[
          { key: "materials", label: "Material requests" },
          { key: "issues", label: "Line issues" },
        ]}
        activeKey={tab}
        onChange={(key) => setParams({ tab: key === "materials" ? undefined : key })}
        ariaLabel="Request types"
        variant="pill"
      />
      {tab === "materials" ? (
        <>
          <DataTable
            columns={materialActionColumns}
            rows={materials.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={materials.isLoading}
            error={materials.error}
            onRetry={() => void materials.refetch()}
            emptyTitle="No material requests"
            emptyDescription="Submit a request to begin the approval workflow."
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
            columns={issueActionColumns}
            rows={issues.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={issues.isLoading}
            error={issues.error}
            onRetry={() => void issues.refetch()}
            emptyTitle="No line issues"
            emptyDescription="Report downtime or material shortages when they occur."
            caption="Line issues"
          />
          <Pagination
            page={page}
            totalPages={issues.data?.total_pages ?? 0}
            total={issues.data?.total ?? 0}
            pageSize={20}
            onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
          />
        </>
      )}
    </div>
  );
}
