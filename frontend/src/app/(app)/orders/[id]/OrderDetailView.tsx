"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { toast } from "sonner";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Package,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import {
  useOrder,
  useOrderMaterialRequests,
  useOrderQcInspections,
  useOrderStockMovements,
  useOrderWorkLogs,
  useUpdateOrderStatus,
} from "@/hooks/useOrders";
import {
  getErrorMessage,
  getFieldErrors,
  isApiError,
} from "@/lib/api-error";
import {
  getAllowedOrderActions,
  MATERIAL_REQUEST_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  QC_RESULT_LABELS,
  WORK_LOG_STATUS_LABELS,
} from "@/lib/status";
import { cancelOrderSchema } from "@/lib/validation/orders";
import { formatDateOnly, formatDateTime } from "@/lib/utils";
import type {
  MaterialRequestWithRelations,
  ProductionOrderWithRelations,
  QcInspectionWithRelations,
  StockMovementWithRelations,
  StockReferenceType,
  WorkLogWithRelations,
} from "@/types/domain";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, buttonStyles } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormField, Textarea, formFieldDescribedBy } from "@/components/ui/FormField";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageSkeleton } from "@/components/ui/Skeletons";

const PAGE_SIZE = 10;

type TabKey =
  | "work-logs"
  | "material-requests"
  | "qc-inspections"
  | "stock-movements";

interface TabDefinition {
  key: TabKey;
  label: string;
  icon: LucideIcon;
}

const TABS: TabDefinition[] = [
  { key: "work-logs", label: "Work logs", icon: ClipboardList },
  { key: "material-requests", label: "Material requests", icon: Package },
  { key: "qc-inspections", label: "QC inspections", icon: ShieldCheck },
  { key: "stock-movements", label: "Stock movements", icon: Boxes },
];

const STOCK_REFERENCE_LABELS: Record<StockReferenceType, string> = {
  material_request: "Material request",
  receiving: "Receiving",
  dispatch: "Dispatch",
  adjustment: "Adjustment",
};

const WORK_LOG_COLUMNS: DataTableColumn<WorkLogWithRelations>[] = [
  {
    key: "worker",
    header: "Worker",
    render: (row) => (
      <div className="min-w-0">
        <p className="font-light text-[#1A1A1A]">{row.worker_name}</p>
        {row.notes && (
          <p className="mt-0.5 max-w-[16rem] text-xs font-light text-[#666157]">
            {row.notes}
          </p>
        )}
      </div>
    ),
  },
  {
    key: "work_date",
    header: "Work date",
    render: (row) => (
      <span className="whitespace-nowrap font-light text-[#1A1A1A]">
        {formatDateOnly(row.work_date)}
      </span>
    ),
  },
  {
    key: "output",
    header: "Output",
    align: "right",
    render: (row) => (
      <span className="whitespace-nowrap tabular-nums font-light text-[#1A1A1A]">
        {row.units_completed} / {row.target_quantity}
      </span>
    ),
  },
  {
    key: "hours",
    header: "Hours",
    align: "right",
    render: (row) => (
      <span className="tabular-nums font-light text-[#1A1A1A]">
        {row.hours_worked}
      </span>
    ),
  },
  {
    key: "reviewer",
    header: "Reviewer",
    render: (row) => (
      <span className="font-light text-[#1A1A1A]">
        {row.reviewer_name ?? "—"}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => (
      <StatusBadge
        status={row.status}
        label={WORK_LOG_STATUS_LABELS[row.status]}
      />
    ),
  },
];

const MATERIAL_REQUEST_COLUMNS: DataTableColumn<MaterialRequestWithRelations>[] =
  [
    {
      key: "item",
      header: "Item",
      render: (row) => (
        <div className="min-w-0">
          <p className="font-light text-[#1A1A1A]">{row.item_name}</p>
          <p className="mt-0.5 text-xs text-[#666157]">{row.item_code}</p>
          {row.notes && (
            <p className="mt-0.5 max-w-[16rem] text-xs font-light text-[#666157]">
              {row.notes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "requested",
      header: "Requested",
      align: "right",
      render: (row) => (
        <span className="tabular-nums font-light text-[#1A1A1A]">
          {row.quantity_requested}
        </span>
      ),
    },
    {
      key: "issued",
      header: "Issued",
      align: "right",
      render: (row) => (
        <span className="tabular-nums font-light text-[#1A1A1A]">
          {row.quantity_issued}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge
          status={row.status}
          label={MATERIAL_REQUEST_STATUS_LABELS[row.status]}
        />
      ),
    },
    {
      key: "requester",
      header: "Requested by",
      render: (row) => (
        <span className="font-light text-[#1A1A1A]">{row.requester_name}</span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (row) => (
        <span className="whitespace-nowrap font-light text-[#1A1A1A]">
          {formatDateTime(row.created_at)}
        </span>
      ),
    },
  ];

const QC_INSPECTION_COLUMNS: DataTableColumn<QcInspectionWithRelations>[] = [
  {
    key: "inspector",
    header: "Inspector",
    render: (row) => (
      <span className="font-light text-[#1A1A1A]">{row.inspector_name}</span>
    ),
  },
  {
    key: "result",
    header: "Result",
    render: (row) => (
      <div className="space-y-1">
        <StatusBadge status={row.result} label={QC_RESULT_LABELS[row.result]} />
        {(row.defect_reason || row.defect_notes) && (
          <p className="max-w-[14rem] text-xs font-light text-[#666157]">
            {[row.defect_reason?.replace(/_/g, " "), row.defect_notes]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
    ),
  },
  {
    key: "passed",
    header: "Passed / submitted",
    align: "right",
    render: (row) => (
      <span className="whitespace-nowrap tabular-nums font-light text-[#1A1A1A]">
        {row.passed_units} / {row.submitted_units}
      </span>
    ),
  },
  {
    key: "defective",
    header: "Defective",
    align: "right",
    render: (row) => (
      <span className="tabular-nums font-light text-[#1A1A1A]">
        {row.defective_units}
      </span>
    ),
  },
  {
    key: "stock",
    header: "Finished stock",
    render: (row) => (
      <span className="font-light text-[#1A1A1A]">
        {row.received_into_stock ? "Received" : "Awaiting receiving"}
      </span>
    ),
  },
  {
    key: "inspected_at",
    header: "Inspected",
    render: (row) => (
      <span className="whitespace-nowrap font-light text-[#1A1A1A]">
        {formatDateTime(row.inspected_at)}
      </span>
    ),
  },
];

const STOCK_MOVEMENT_COLUMNS: DataTableColumn<StockMovementWithRelations>[] = [
  {
    key: "item",
    header: "Item",
    render: (row) => (
      <div className="min-w-0">
        <p className="font-light text-[#1A1A1A]">{row.item_name}</p>
        <p className="mt-0.5 text-xs text-[#666157]">{row.item_code}</p>
        {row.notes && (
          <p className="mt-0.5 max-w-[16rem] text-xs font-light text-[#666157]">
            {row.notes}
          </p>
        )}
      </div>
    ),
  },
  {
    key: "type",
    header: "Type",
    render: (row) => <StatusBadge status={row.movement_type} />,
  },
  {
    key: "quantity",
    header: "Quantity",
    align: "right",
    render: (row) => (
      <span className="tabular-nums font-light text-[#1A1A1A]">
        {row.quantity}
      </span>
    ),
  },
  {
    key: "reference",
    header: "Reference",
    render: (row) => (
      <div className="min-w-0">
        <p className="font-light text-[#1A1A1A]">
          {STOCK_REFERENCE_LABELS[row.reference_type]}
        </p>
        {row.batch_code && (
          <p className="mt-0.5 text-xs text-[#666157]">{row.batch_code}</p>
        )}
      </div>
    ),
  },
  {
    key: "recorded_by",
    header: "Recorded by",
    render: (row) => (
      <span className="font-light text-[#1A1A1A]">{row.recorder_name}</span>
    ),
  },
  {
    key: "created_at",
    header: "Date",
    render: (row) => (
      <span className="whitespace-nowrap font-light text-[#1A1A1A]">
        {formatDateTime(row.created_at)}
      </span>
    ),
  },
];

function SummaryItem({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white/45 px-4 py-3">
      <dt className="text-xs text-[#666157]">{label}</dt>
      <dd className="mt-1 text-sm font-light text-[#1A1A1A] [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  );
}

function progressPercent(order: ProductionOrderWithRelations): number {
  if (order.target_quantity <= 0) return 0;
  return Math.min(
    100,
    Math.max(0, Math.round((order.completed_quantity / order.target_quantity) * 100))
  );
}

export function OrderDetailView({ orderId }: { orderId: string }) {
  const session = useSession();
  const orderQuery = useOrder(orderId);
  const orderReady = orderQuery.isSuccess;

  const [activeTab, setActiveTab] = useState<TabKey>("work-logs");
  const [workLogPage, setWorkLogPage] = useState(1);
  const [materialRequestPage, setMaterialRequestPage] = useState(1);
  const [qcInspectionPage, setQcInspectionPage] = useState(1);
  const [stockMovementPage, setStockMovementPage] = useState(1);

  const workLogsQuery = useOrderWorkLogs(
    orderId,
    { page: workLogPage, page_size: PAGE_SIZE },
    { enabled: orderReady }
  );
  const materialRequestsQuery = useOrderMaterialRequests(
    orderId,
    { page: materialRequestPage, page_size: PAGE_SIZE },
    { enabled: orderReady }
  );
  const qcInspectionsQuery = useOrderQcInspections(
    orderId,
    { page: qcInspectionPage, page_size: PAGE_SIZE },
    { enabled: orderReady }
  );
  const stockMovementsQuery = useOrderStockMovements(
    orderId,
    { page: stockMovementPage, page_size: PAGE_SIZE },
    { enabled: orderReady }
  );

  const statusMutation = useUpdateOrderStatus(orderId);

  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelFieldError, setCancelFieldError] = useState<string | null>(null);
  const [cancelServerError, setCancelServerError] = useState<string | null>(
    null
  );

  if (orderQuery.isLoading) {
    return <PageSkeleton />;
  }

  if (orderQuery.isError || !orderQuery.data) {
    const notFound =
      isApiError(orderQuery.error) && orderQuery.error.status === 404;
    return (
      <div className="space-y-6">
        <PageHeader
          title={notFound ? "Order not found" : "Order details"}
          description={
            notFound
              ? "The requested production order could not be found."
              : "Open a production order to review its details and progress."
          }
          actions={
            <Link href="/orders" className={buttonStyles("secondary", "sm")}>
              <ArrowLeft
                className="h-3.5 w-3.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Back to orders
            </Link>
          }
        />
        <div className="glass-card rounded-3xl p-4">
          <ErrorState
            title={notFound ? "Order not found" : "Could not load this order"}
            description={
              notFound
                ? "This production order does not exist or may have been removed."
                : getErrorMessage(orderQuery.error)
            }
            onRetry={
              notFound ? undefined : () => void orderQuery.refetch()
            }
          />
        </div>
      </div>
    );
  }

  const order = orderQuery.data;
  const role = session.data?.role;
  const allowedActions = role
    ? getAllowedOrderActions(role, order.status)
    : [];
  const canComplete = allowedActions.includes("complete");
  const canCancel = allowedActions.includes("cancel");
  const readOnlyRole = role === "plant_manager" || role === "supervisor";
  const percent = progressPercent(order);

  const tabCounts: Record<TabKey, number | undefined> = {
    "work-logs": workLogsQuery.data?.total,
    "material-requests": materialRequestsQuery.data?.total,
    "qc-inspections": qcInspectionsQuery.data?.total,
    "stock-movements": stockMovementsQuery.data?.total,
  };

  function openCompleteDialog() {
    setCompleteError(null);
    statusMutation.reset();
    setCompleteOpen(true);
  }

  function openCancelDialog() {
    setCancelReason("");
    setCancelFieldError(null);
    setCancelServerError(null);
    statusMutation.reset();
    setCancelOpen(true);
  }

  function handleComplete() {
    setCompleteError(null);
    statusMutation.mutate(
      { action: "complete" },
      {
        onSuccess: (updated) => {
          toast.success(`Order ${updated.order_number} marked as completed`);
          setCompleteOpen(false);
        },
        onError: (error) => {
          const message = getErrorMessage(error);
          setCompleteError(message);
          toast.error(message);
        },
      }
    );
  }

  function handleCancel() {
    const parsed = cancelOrderSchema.safeParse({ reason: cancelReason });
    if (!parsed.success) {
      setCancelFieldError(
        parsed.error.issues[0]?.message ?? "Enter a reason for cancelling this order"
      );
      return;
    }
    setCancelFieldError(null);
    setCancelServerError(null);
    statusMutation.mutate(
      { action: "cancel", reason: parsed.data.reason },
      {
        onSuccess: (updated) => {
          toast.success(`Order ${updated.order_number} cancelled`);
          setCancelOpen(false);
          setCancelReason("");
        },
        onError: (error) => {
          const message = getErrorMessage(error);
          setCancelServerError(message);
          const fieldErrors = getFieldErrors(error);
          if (fieldErrors.reason) {
            setCancelFieldError(fieldErrors.reason);
          }
          toast.error(message);
        },
      }
    );
  }

  function renderTabPanel() {
    if (activeTab === "work-logs") {
      return (
        <div className="space-y-4">
          <DataTable<WorkLogWithRelations>
            columns={WORK_LOG_COLUMNS}
            rows={workLogsQuery.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={workLogsQuery.isLoading}
            error={workLogsQuery.error}
            onRetry={() => void workLogsQuery.refetch()}
            caption="Work logs for this order"
            emptyTitle="No work logs yet"
            emptyDescription="Work submitted for this order will appear here for supervisor review."
          />
          {workLogsQuery.data && workLogsQuery.data.total > 0 && (
            <Pagination
              page={workLogPage}
              totalPages={workLogsQuery.data.total_pages}
              total={workLogsQuery.data.total}
              pageSize={workLogsQuery.data.page_size}
              onPageChange={setWorkLogPage}
            />
          )}
        </div>
      );
    }

    if (activeTab === "material-requests") {
      return (
        <div className="space-y-4">
          <DataTable<MaterialRequestWithRelations>
            columns={MATERIAL_REQUEST_COLUMNS}
            rows={materialRequestsQuery.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={materialRequestsQuery.isLoading}
            error={materialRequestsQuery.error}
            onRetry={() => void materialRequestsQuery.refetch()}
            caption="Material requests for this order"
            emptyTitle="No material requests"
            emptyDescription="Material requests raised for this order will appear here."
          />
          {materialRequestsQuery.data && materialRequestsQuery.data.total > 0 && (
            <Pagination
              page={materialRequestPage}
              totalPages={materialRequestsQuery.data.total_pages}
              total={materialRequestsQuery.data.total}
              pageSize={materialRequestsQuery.data.page_size}
              onPageChange={setMaterialRequestPage}
            />
          )}
        </div>
      );
    }

    if (activeTab === "qc-inspections") {
      return (
        <div className="space-y-4">
          <DataTable<QcInspectionWithRelations>
            columns={QC_INSPECTION_COLUMNS}
            rows={qcInspectionsQuery.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={qcInspectionsQuery.isLoading}
            error={qcInspectionsQuery.error}
            onRetry={() => void qcInspectionsQuery.refetch()}
            caption="QC inspections for this order"
            emptyTitle="No QC inspections yet"
            emptyDescription="Approved work logs appear here once quality control records an inspection."
          />
          {qcInspectionsQuery.data && qcInspectionsQuery.data.total > 0 && (
            <Pagination
              page={qcInspectionPage}
              totalPages={qcInspectionsQuery.data.total_pages}
              total={qcInspectionsQuery.data.total}
              pageSize={qcInspectionsQuery.data.page_size}
              onPageChange={setQcInspectionPage}
            />
          )}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <DataTable<StockMovementWithRelations>
          columns={STOCK_MOVEMENT_COLUMNS}
          rows={stockMovementsQuery.data?.items ?? []}
          rowKey={(row) => row.id}
          loading={stockMovementsQuery.isLoading}
          error={stockMovementsQuery.error}
          onRetry={() => void stockMovementsQuery.refetch()}
          caption="Stock movements for this order"
          emptyTitle="No stock movements yet"
          emptyDescription="Receipts and material issues linked to this order's batch will appear here."
        />
        {stockMovementsQuery.data && stockMovementsQuery.data.total > 0 && (
          <Pagination
            page={stockMovementPage}
            totalPages={stockMovementsQuery.data.total_pages}
            total={stockMovementsQuery.data.total}
            pageSize={stockMovementsQuery.data.page_size}
            onPageChange={setStockMovementPage}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={order.order_number}
        description={`${order.sku.name} · Batch ${order.batch_code}`}
        actions={
          <>
            <Link href="/orders" className={buttonStyles("secondary", "sm")}>
              <ArrowLeft
                className="h-3.5 w-3.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Back to orders
            </Link>
            {canComplete && (
              <Button size="sm" onClick={openCompleteDialog}>
                <CheckCircle2
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Complete order
              </Button>
            )}
            {canCancel && (
              <Button variant="danger" size="sm" onClick={openCancelDialog}>
                <XCircle
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Cancel order
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)]">
        <section
          className="glass-card min-w-0 rounded-3xl p-5 sm:p-6"
          aria-labelledby="order-summary-heading"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
                Order summary
              </p>
              <h2
                id="order-summary-heading"
                className="mt-1 text-xl font-light tracking-[-0.02em] text-[#1A1A1A]"
              >
                {order.sku.name}
              </h2>
              <p className="mt-1 text-xs font-light text-[#666157]">
                {order.sku.code} · Batch {order.batch_code}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={order.status}
                label={ORDER_STATUS_LABELS[order.status]}
              />
              {readOnlyRole && (
                <span className="inline-flex items-center rounded-full border border-[#1A1A1A]/15 bg-white/65 px-2.5 py-1 text-[11px] font-medium leading-none text-[#666157]">
                  Read-only view
                </span>
              )}
            </div>
          </div>

          <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <SummaryItem label="Department">{order.department_name}</SummaryItem>
            <SummaryItem label="Production line">{order.line_name}</SummaryItem>
            <SummaryItem label="Supervisor">{order.supervisor_name}</SummaryItem>
            <SummaryItem label="Target quantity">
              {order.target_quantity} {order.sku.unit}
            </SummaryItem>
            <SummaryItem label="Completed output">
              {order.completed_quantity} / {order.target_quantity} {order.sku.unit}
            </SummaryItem>
            <SummaryItem label="Due date">
              {formatDateOnly(order.due_date)}
            </SummaryItem>
            <SummaryItem label="Created by">{order.creator_name}</SummaryItem>
            <SummaryItem label="Created at">
              {formatDateTime(order.created_at)}
            </SummaryItem>
            <SummaryItem
              label={order.completed_at ? "Completed at" : "Last updated"}
            >
              {formatDateTime(order.completed_at ?? order.updated_at)}
            </SummaryItem>
          </dl>

          <div className="mt-5">
            <div className="flex items-center justify-between gap-3 text-xs text-[#666157]">
              <span>Completion progress</span>
              <span className="tabular-nums">{percent}%</span>
            </div>
            <div
              className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#1A1A1A]/10"
              role="progressbar"
              aria-label={`${order.order_number} completion progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div
                className="h-full rounded-full bg-[#3F7D58]"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          {order.status === "cancelled" && order.cancel_reason && (
            <div
              role="status"
              className="mt-5 rounded-2xl border border-[#C2331A]/25 bg-[#C2331A]/8 px-4 py-3 text-sm"
            >
              <p className="font-medium text-[#1A1A1A]">Cancellation reason</p>
              <p className="mt-1 font-light text-[#666157] [overflow-wrap:anywhere]">
                {order.cancel_reason}
              </p>
            </div>
          )}

          {readOnlyRole &&
            order.status !== "completed" &&
            order.status !== "cancelled" && (
              <p className="mt-5 text-xs font-light leading-relaxed text-[#666157]">
                Read-only view: only admins and department heads can change an
                order&apos;s status.
              </p>
            )}
        </section>

        <section
          className="glass-card min-w-0 rounded-3xl p-5 sm:p-6"
          aria-labelledby="status-history-heading"
        >
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
            Activity
          </p>
          <h2
            id="status-history-heading"
            className="mt-1 text-lg font-normal tracking-[-0.015em] text-[#1A1A1A]"
          >
            Status history
          </h2>
          {order.status_history.length === 0 ? (
            <EmptyState
              compact
              title="No status history yet"
              description="Status changes for this order will appear here."
            />
          ) : (
            <ol className="mt-5 space-y-4">
              {order.status_history.map((entry, index) => (
                <li
                  key={`${entry.status}-${entry.at}-${index}`}
                  className="relative flex gap-3"
                >
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#FF4B1F]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        status={entry.status}
                        label={ORDER_STATUS_LABELS[entry.status]}
                      />
                      <span className="text-xs font-light text-[#666157]">
                        {formatDateTime(entry.at)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-light text-[#666157]">
                      By {entry.by_name}
                    </p>
                    {entry.note && (
                      <p className="mt-1 text-xs font-light text-[#1A1A1A] [overflow-wrap:anywhere]">
                        {entry.note}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Order related records"
          className="glass-card inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1.5"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            const count = tabCounts[tab.key];
            const panelId = `order-tabpanel-${tab.key}`;
            const tabId = `order-tab-${tab.key}`;
            return (
              <button
                key={tab.key}
                id={tabId}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId}
                onClick={() => setActiveTab(tab.key)}
                className={
                  selected
                    ? "focus-ring inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1A1A1A] px-3 py-2 text-xs font-normal text-[#F7F4ED] sm:text-sm"
                    : "focus-ring inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-normal text-[#1A1A1A] transition-colors hover:bg-white/70 sm:text-sm"
                }
              >
                <Icon
                  className="h-3.5 w-3.5"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{tab.label}</span>
                {count !== undefined && (
                  <span
                    className={
                      selected
                        ? "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/15 px-1.5 text-[10px] tabular-nums text-[#F7F4ED]"
                        : "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1A1A1A]/8 px-1.5 text-[10px] tabular-nums text-[#666157]"
                    }
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          id={`order-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`order-tab-${activeTab}`}
        >
          {renderTabPanel()}
        </div>
      </div>

      <ConfirmDialog
        open={completeOpen}
        onClose={() => {
          if (!statusMutation.isPending) setCompleteOpen(false);
        }}
        onConfirm={handleComplete}
        title="Complete this order?"
        description={`Mark ${order.order_number} as completed. This locks the order from further status changes and records it in the audit history.`}
        confirmLabel="Complete order"
        pending={statusMutation.isPending}
      >
        <div className="mt-3 space-y-3">
          <div className="rounded-2xl bg-white/60 px-3.5 py-3 text-xs font-light text-[#666157]">
            Batch {order.batch_code} · {order.completed_quantity} /{" "}
            {order.target_quantity} {order.sku.unit} recorded as completed
            output.
          </div>
          {completeError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-3.5 py-3 text-sm text-[#C2331A]"
            >
              {completeError}
            </div>
          )}
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => {
          if (!statusMutation.isPending) setCancelOpen(false);
        }}
        onConfirm={handleCancel}
        title="Cancel this order?"
        description={`Cancelling ${order.order_number} is permanent. The order will be locked and kept in history with your reason.`}
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        destructive
        pending={statusMutation.isPending}
      >
        <div className="mt-3 space-y-3">
          <FormField
            label="Reason for cancelling"
            htmlFor="cancel_reason"
            error={cancelFieldError ?? undefined}
            hint="Required, 5–500 characters."
            required
          >
            <Textarea
              id="cancel_reason"
              value={cancelReason}
              onChange={(event) => {
                setCancelReason(event.target.value);
                if (cancelFieldError) setCancelFieldError(null);
                if (cancelServerError) setCancelServerError(null);
              }}
              placeholder="Explain why this order is being cancelled"
              maxLength={500}
              rows={3}
              invalid={Boolean(cancelFieldError)}
              aria-describedby={formFieldDescribedBy(
                "cancel_reason",
                cancelFieldError ?? undefined,
                "Required, 5–500 characters."
              )}
              disabled={statusMutation.isPending}
            />
          </FormField>
          <p className="-mt-1 text-right text-[11px] tabular-nums text-[#666157]">
            {cancelReason.trim().length}/500
          </p>
          {cancelServerError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-3.5 py-3 text-sm text-[#C2331A]"
            >
              {cancelServerError}
            </div>
          )}
        </div>
      </ConfirmDialog>
    </div>
  );
}
