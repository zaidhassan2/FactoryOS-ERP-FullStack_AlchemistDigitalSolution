"use client";

import Link from "next/link";
import { AlertTriangle, Package, Truck, CheckCircle } from "lucide-react";
import { useInventorySummary, useReceivingQueue } from "@/hooks/useInventory";
import { todayDateOnly } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDateTime } from "@/lib/utils";
import type { ReceivingQueueItem } from "@/types/api";

const queueColumns: DataTableColumn<ReceivingQueueItem>[] = [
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
  {
    key: "action",
    header: "",
    align: "right",
    render: (row) => (
      <Link
        href={`/inventory/requests?receive=${row.qc_inspection_id}`}
        className="focus-ring rounded-full text-sm text-[#1A1A1A] underline underline-offset-4"
      >
        Receive
      </Link>
    ),
  },
];

export function InventoryDashboard() {
  const today = todayDateOnly();
  const summaryQuery = useInventorySummary(today);
  const queueQuery = useReceivingQueue({ page: 1, page_size: 5 });

  if (summaryQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Inventory dashboard"
          description="Stock health, requests, receiving, and ledger activity."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Low stock items" value="—" loading />
          <StatCard label="Pending requests" value="—" loading />
          <StatCard label="Received today" value="—" loading />
          <StatCard label="Dispatches today" value="—" loading />
        </div>
      </div>
    );
  }

  if (summaryQuery.error) {
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState
          description="Unable to load inventory summary."
          onRetry={() => void summaryQuery.refetch()}
        />
      </div>
    );
  }

  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory dashboard"
        description="Stock health, requests, receiving, and ledger activity."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Low stock items"
          value={summary?.low_stock_items ?? 0}
          hint="Items at or below reorder level"
          icon={AlertTriangle}
        />
        <StatCard
          label="Pending requests"
          value={summary?.pending_material_requests ?? 0}
          hint="Material requests awaiting approval"
          icon={Package}
        />
        <StatCard
          label="Received today"
          value={summary?.finished_goods_received_today ?? 0}
          hint="Finished goods received into stock"
          icon={CheckCircle}
        />
        <StatCard
          label="Dispatches today"
          value={summary?.dispatches_today ?? 0}
          hint="Items dispatched today"
          icon={Truck}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-light text-[#1A1A1A]">Receiving queue</h2>
            <p className="text-sm text-[#666157]">QC-passed batches awaiting stock receipt</p>
          </div>
          <Link
            href="/inventory/requests"
            className="text-sm text-[#1A1A1A] underline underline-offset-4"
          >
            View all
          </Link>
        </div>
        <DataTable
          columns={queueColumns}
          rows={queueQuery.data?.items ?? []}
          rowKey={(row) => row.qc_inspection_id}
          loading={queueQuery.isLoading}
          error={queueQuery.error}
          onRetry={() => void queueQuery.refetch()}
          emptyTitle="No batches pending receipt"
          emptyDescription="QC-passed inspections will appear here for stock receipt."
          caption="Receiving queue"
        />
      </section>
    </div>
  );
}
