"use client";

import Link from "next/link";
import { ClipboardCheck, TrendingUp, AlertTriangle, CheckCircle } from "lucide-react";
import { useQcSummary, useQcQueue, useQcDefectTrend, useQcTopDefects } from "@/hooks/useQc";
import { todayDateOnly } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { DefectTrendChart } from "@/components/ui/Charts";
import { formatDateTime } from "@/lib/utils";
import type { QcQueueItem } from "@/types/api";

const queueColumns: DataTableColumn<QcQueueItem>[] = [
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
    key: "worker",
    header: "Worker",
    render: (row) => <span className="font-normal">{row.worker_name}</span>,
  },
  {
    key: "line",
    header: "Line",
    render: (row) => <span className="text-xs">{row.line_name}</span>,
  },
  {
    key: "units",
    header: "Approved units",
    render: (row) => (
      <span className="tabular-nums">
        {row.approved_units} / {row.target_quantity}
      </span>
    ),
  },
  {
    key: "approved",
    header: "Approved",
    render: (row) => <span className="text-xs">{formatDateTime(row.approved_at)}</span>,
  },
  {
    key: "reinspection",
    header: "",
    render: (row) =>
      row.is_reinspection ? (
        <span className="rounded-full bg-[#F5B82E]/20 px-2 py-0.5 text-xs font-medium text-[#1A1A1A]">
          Re-inspection
        </span>
      ) : null,
  },
  {
    key: "action",
    header: "",
    align: "right",
    render: (row) => (
      <Link
        href={`/qc/inspect/${row.work_log_id}`}
        className="focus-ring rounded-full text-sm text-[#1A1A1A] underline underline-offset-4"
      >
        Inspect
      </Link>
    ),
  },
];

const defectColumns: DataTableColumn<{
  defect_reason: string;
  defective_units: number;
  inspection_count: number;
}>[] = [
  {
    key: "reason",
    header: "Defect reason",
    render: (row) => <span className="font-normal">{row.defect_reason.replace(/_/g, " ")}</span>,
  },
  {
    key: "units",
    header: "Defective units",
    render: (row) => <span className="tabular-nums">{row.defective_units}</span>,
  },
  {
    key: "count",
    header: "Inspections",
    render: (row) => <span className="tabular-nums">{row.inspection_count}</span>,
  },
];

export function QcDashboard() {
  const today = todayDateOnly();

  const summaryQuery = useQcSummary(today);
  const queueQuery = useQcQueue({ page: 1, page_size: 10 });
  const defectTrendQuery = useQcDefectTrend({
    date_from: today,
    date_to: today,
    group_by: "day",
  });
  const topDefectsQuery = useQcTopDefects({ limit: 5 });

  if (summaryQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="QC dashboard"
          description="Inspection queue, results, and defect trends."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Awaiting inspection" value="—" loading />
          <StatCard label="Pass rate today" value="—" loading />
          <StatCard label="Defects today" value="—" loading />
          <StatCard label="Inspected today" value="—" loading />
        </div>
        <ChartCard title="Defect trend" loading>
          <span />
        </ChartCard>
      </div>
    );
  }

  if (summaryQuery.error) {
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState
          description="Unable to load QC summary."
          onRetry={() => void summaryQuery.refetch()}
        />
      </div>
    );
  }

  const summary = summaryQuery.data;
  const defectData = defectTrendQuery.data?.items ?? [];
  const topDefects = topDefectsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="QC dashboard"
        description="Inspection queue, results, and defect trends."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Awaiting inspection"
          value={summary?.awaiting_inspection ?? 0}
          hint="Approved logs pending QC"
          icon={ClipboardCheck}
        />
        <StatCard
          label="Pass rate today"
          value={
            summary?.pass_rate_today !== null && summary?.pass_rate_today !== undefined
              ? `${(summary.pass_rate_today * 100).toFixed(1)}%`
              : "—"
          }
          hint="Passed inspections today"
          icon={TrendingUp}
        />
        <StatCard
          label="Defects today"
          value={summary?.defects_today ?? 0}
          hint="Total defective units today"
          icon={AlertTriangle}
        />
        <StatCard
          label="Inspected today"
          value={summary?.inspected_today ?? 0}
          hint="Total inspections today"
          icon={CheckCircle}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <ChartCard
          title="Defect trend"
          description="Defective units over time"
          empty={defectData.length === 0}
          emptyTitle="No defect data"
          emptyDescription="Inspections will appear here once QC reviews begin."
        >
          <DefectTrendChart data={defectData} />
        </ChartCard>

        <section className="glass-card rounded-2xl p-5">
          <h2 className="text-base font-normal text-[#1A1A1A]">Top defect reasons</h2>
          <p className="mt-1 text-xs text-[#666157]">Most frequent defects</p>
          <div className="mt-4">
            <DataTable
              columns={defectColumns}
              rows={topDefects}
              rowKey={(row) => row.defect_reason}
              loading={topDefectsQuery.isLoading}
              error={topDefectsQuery.error}
              onRetry={() => void topDefectsQuery.refetch()}
              emptyTitle="No defects recorded"
              emptyDescription="Defect reasons will appear after inspections with defects."
              caption="Top defect reasons"
            />
          </div>
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-light text-[#1A1A1A]">Inspection queue</h2>
            <p className="text-sm text-[#666157]">Approved work logs awaiting QC review</p>
          </div>
          <Link href="/qc/history" className="text-sm text-[#1A1A1A] underline underline-offset-4">
            View history
          </Link>
        </div>
        <DataTable
          columns={queueColumns}
          rows={queueQuery.data?.items ?? []}
          rowKey={(row) => row.work_log_id}
          loading={queueQuery.isLoading}
          error={queueQuery.error}
          onRetry={() => void queueQuery.refetch()}
          emptyTitle="No inspections pending"
          emptyDescription="Approved work logs will appear here for inspection."
          caption="Inspection queue"
        />
      </section>
    </div>
  );
}
