"use client";

import Link from "next/link";
import { ArrowRight, ClipboardCheck, Factory, Package, Users, Zap } from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import { useDepartmentOverview } from "@/hooks/useDepartment";
import { todayDateOnly } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { TargetVsActualChart } from "@/components/ui/Charts";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDateOnly } from "@/lib/utils";
import type { DepartmentOverviewResponse } from "@/services/department";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

const materialUsageColumns: DataTableColumn<DepartmentOverviewResponse["material_usage"][number]>[
] = [
  {
    key: "item",
    header: "Material",
    render: (row) => <span className="font-light">{row.item_name}</span>,
  },
  {
    key: "quantity",
    header: "Quantity Used",
    render: (row) => (
      <span className="tabular-nums">
        {formatNumber(row.quantity_used)} {row.unit}
      </span>
    ),
  },
];

export function DepartmentDashboard() {
  const session = useSession();
  const user = session.data;
  const date = todayDateOnly();
  const departmentId = user?.department_id;

  const overviewQuery = useDepartmentOverview(departmentId ?? undefined, date);

  if (session.isLoading || overviewQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Department dashboard"
          description="Department performance, quality, and attendance."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Target vs Actual" value="—" loading />
          <StatCard label="QC Pass Rate" value="—" loading />
          <StatCard label="Attendance" value="—" loading />
          <StatCard label="Efficiency" value="—" loading />
        </div>
        <ChartCard title="Target vs actual" loading>
          <span />
        </ChartCard>
      </div>
    );
  }

  if (overviewQuery.error) {
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState
          description="Unable to load department overview."
          onRetry={() => void overviewQuery.refetch()}
        />
      </div>
    );
  }

  const overview = overviewQuery.data;
  if (!overview) {
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState description="No department data available." />
      </div>
    );
  }

  const { target_vs_actual, qc_pass_rate, attendance_summary, efficiency_percent, material_usage } =
    overview;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department dashboard"
        description={`${overview.department.name} performance and operations.`}
        actions={
          <Link
            href="/department/lines"
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-cream transition-colors hover:bg-ink/90"
          >
            Lines & People
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Target vs Actual"
          value={`${formatNumber(target_vs_actual.actual)} / ${formatNumber(target_vs_actual.target)}`}
          icon={Factory}
          hint="Units produced vs target"
        />
        <StatCard
          label="QC Pass Rate"
          value={qc_pass_rate !== null ? formatPercent(qc_pass_rate) : "—"}
          icon={ClipboardCheck}
          hint="Quality inspection pass rate"
        />
        <StatCard
          label="Attendance"
          value={`${attendance_summary.present} / ${attendance_summary.total}`}
          icon={Users}
          hint="Workers present today"
        />
        <StatCard
          label="Efficiency"
          value={formatPercent(efficiency_percent / 100)}
          icon={Zap}
          hint="Output efficiency vs target"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Target vs Actual" description="Daily production output vs target">
          <TargetVsActualChart
            data={[
              {
                label: formatDateOnly(date),
                target: target_vs_actual.target,
                actual: target_vs_actual.actual,
              },
            ]}
          />
        </ChartCard>

        <div className="glass-card rounded-3xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <Package className="h-5 w-5 text-ink" />
            <h3 className="text-lg font-light">Material Usage</h3>
          </div>
          {material_usage.length > 0 ? (
            <DataTable
              columns={materialUsageColumns}
              rows={material_usage}
              rowKey={(row) => row.item_name}
              emptyTitle="No material usage"
              emptyDescription="Material usage will appear here once requests are issued."
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-sand/50 p-6 text-center">
              <p className="text-sm text-muted">No material requests issued yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
