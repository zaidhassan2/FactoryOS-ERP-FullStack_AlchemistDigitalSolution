"use client";

import Link from "next/link";
import { ClipboardCheck, TriangleAlert, Users, ClipboardList } from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import { useLineSummary, useSupervisorLines } from "@/hooks/useSupervisor";
import { useProductionLines } from "@/hooks/useOrganization";
import { todayDateOnly } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { TargetVsActualChart } from "@/components/ui/Charts";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDateTime } from "@/lib/utils";
import type { WorkLogWithRelations } from "@/types/domain";

const previewColumns: DataTableColumn<WorkLogWithRelations>[] = [
  {
    key: "worker",
    header: "Worker",
    render: (row) => <span className="font-light">{row.worker_name}</span>,
  },
  {
    key: "batch",
    header: "Batch",
    render: (row) => <span className="font-light">{row.batch_code}</span>,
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

export function SupervisorDashboard() {
  const session = useSession();
  const user = session.data;
  const date = todayDateOnly();
  const linesQuery = useSupervisorLines();
  const lines = linesQuery.data?.items ?? [];
  const lineId =
    user?.line_id ??
    lines.find((line) => line.supervisor_name === user?.full_name)?.id ??
    lines[0]?.id ??
    "";
  const summaryQuery = useLineSummary(lineId, date, {
    enabled: Boolean(lineId),
  });
  const productionLinesQuery = useProductionLines(
    { include_inactive: false },
    { enabled: !linesQuery.isLoading },
  );
  const line =
    linesQuery.data?.items.find((item) => item.id === lineId) ??
    productionLinesQuery.data?.find((item) => item.id === lineId);

  if (session.isLoading || linesQuery.isLoading || (Boolean(lineId) && summaryQuery.isLoading)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Supervisor dashboard"
          description="Line performance, team activity, and review queues."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Workers on shift" value="—" loading />
          <StatCard label="Orders in progress" value="—" loading />
          <StatCard label="Pending reviews" value="—" loading />
          <StatCard label="Open issues" value="—" loading />
        </div>
        <ChartCard title="Target vs actual" loading>
          <span />
        </ChartCard>
      </div>
    );
  }

  if (linesQuery.error)
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState
          description="Unable to load your production line."
          onRetry={() => void linesQuery.refetch()}
        />
      </div>
    );
  if (!lineId)
    return (
      <div className="glass-card rounded-3xl p-8">
        <PageHeader
          title="No line assigned"
          description="Ask an administrator to assign you to an active production line."
        />
      </div>
    );
  if (summaryQuery.error)
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState
          description="Unable to load the line summary."
          onRetry={() => void summaryQuery.refetch()}
        />
      </div>
    );

  const summary = summaryQuery.data;
  const chartData = summary
    ? [
        {
          label: "Today",
          target: summary.target_vs_actual.target,
          actual: summary.target_vs_actual.actual,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={line?.name ?? "Line dashboard"}
        description={`Operations overview for ${date}.`}
        actions={
          <Link
            href="/supervisor/reviews"
            className="focus-ring rounded-full text-sm text-[#1A1A1A] underline underline-offset-4"
          >
            Review submissions
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Workers on shift"
          value={summary?.workers_on_shift ?? 0}
          icon={Users}
          hint="Active workers assigned to this line"
        />
        <StatCard
          label="Orders in progress"
          value={summary?.orders_in_progress ?? 0}
          icon={ClipboardList}
          hint="Non-terminal production orders"
        />
        <StatCard
          label="Pending reviews"
          value={summary?.pending_reviews ?? 0}
          icon={ClipboardCheck}
          hint="Submitted output awaiting approval"
        />
        <StatCard
          label="Open issues"
          value={summary?.open_issues ?? 0}
          icon={TriangleAlert}
          hint="Downtime or material issues"
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <ChartCard
          title="Target vs actual"
          description="Completed units compared with the line target today."
          empty={chartData[0]?.target === 0 && chartData[0]?.actual === 0}
          emptyTitle="No production target yet"
          emptyDescription="Create or activate an order to see line output."
        >
          <TargetVsActualChart data={chartData} />
        </ChartCard>
        <section className="glass-card rounded-2xl p-5">
          <h2 className="text-base font-normal">Quick actions</h2>
          <div className="mt-4 grid gap-2">
            <Link
              className="focus-ring rounded-xl border border-[#1A1A1A]/10 p-3 text-sm hover:bg-white/60"
              href="/supervisor/assignments"
            >
              Assign production work
            </Link>
            <Link
              className="focus-ring rounded-xl border border-[#1A1A1A]/10 p-3 text-sm hover:bg-white/60"
              href="/supervisor/requests"
            >
              Request materials or report an issue
            </Link>
            <Link
              className="focus-ring rounded-xl border border-[#1A1A1A]/10 p-3 text-sm hover:bg-white/60"
              href="/orders"
            >
              View line orders
            </Link>
          </div>
        </section>
      </div>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-light">Review queue preview</h2>
            <p className="text-sm text-[#666157]">Latest submitted work logs on this line.</p>
          </div>
          <Link href="/supervisor/reviews" className="text-sm underline underline-offset-4">
            Open reviews
          </Link>
        </div>
        <DataTable
          columns={previewColumns}
          rows={summary?.review_queue_preview ?? []}
          rowKey={(row) => row.id}
          emptyTitle="No pending reviews"
          emptyDescription="Submitted worker output will appear here for approval or rejection."
          caption="Pending review preview"
        />
      </section>
    </div>
  );
}
