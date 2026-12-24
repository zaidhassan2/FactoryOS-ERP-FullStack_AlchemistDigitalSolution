"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowRight, ClipboardCheck, Factory, Package, TriangleAlert, Users } from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import {
  useDepartments,
  useDepartmentOverview,
  useDepartmentLines,
} from "@/hooks/useDepartment";
import { addDaysDateOnly, todayDateOnly } from "@/lib/dates";
import { formatDateOnly } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { TargetVsActualChart } from "@/components/ui/Charts";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterBar } from "@/components/ui/FilterBar";
import { DateRangeFilter } from "@/components/ui/DateRangeFilter";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import type { DepartmentOverviewResponse } from "@/services/department";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

const materialUsageColumns: DataTableColumn<
  DepartmentOverviewResponse["material_usage"][number]
>[] = [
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = session.data;
  const departmentsQuery = useDepartments();
  const deptParam = searchParams.get("dept") ?? "";
  const departmentId =
    user?.department_id ??
    departmentsQuery.data?.items.find((item) => item.id === deptParam)?.id ??
    departmentsQuery.data?.items[0]?.id;
  const today = todayDateOnly();

  const dateFrom = searchParams.get("date_from") ?? addDaysDateOnly(today, -6);
  const dateTo = searchParams.get("date_to") ?? today;
  const lineId = searchParams.get("line_id") ?? "";

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    const qs = params.toString();
    router.replace(`/department${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const overviewParams = {
    date_from: dateFrom,
    date_to: dateTo,
    line_id: lineId || undefined,
  };
  const overviewQuery = useDepartmentOverview(departmentId, overviewParams);
  const linesQuery = useDepartmentLines(departmentId);

  const activeFilterCount =
    (searchParams.get("date_from") ? 1 : 0) +
    (searchParams.get("date_to") ? 1 : 0) +
    (searchParams.get("line_id") ? 1 : 0);

  if (
    session.isLoading ||
    overviewQuery.isLoading ||
    (!user?.department_id && departmentsQuery.isLoading)
  ) {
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
          <StatCard label="Open Escalations" value="—" loading />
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

  const { target_vs_actual, daily, qc_pass_rate, attendance_summary, open_escalations } = overview;
  const hasData = daily.some((point) => point.target > 0 || point.actual > 0);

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

      <FilterBar
        title="Dashboard filters"
        activeFilterCount={activeFilterCount}
        onReset={() => router.replace("/department", { scroll: false })}
      >
        {!user?.department_id && (
          <div className="w-full sm:w-56">
            <Select
              label="Department"
              hideLabel
              value={departmentId ?? ""}
              onChange={(event) => updateParams({ dept: event.target.value || null })}
              options={(departmentsQuery.data?.items ?? []).map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
          </div>
        )}
        <DateRangeFilter
          from={dateFrom}
          to={dateTo}
          onChange={(value) =>
            updateParams({ date_from: value.from || null, date_to: value.to || null })
          }
        />
        <div className="w-full sm:w-56">
          <Select
            label="Line"
            hideLabel
            value={lineId}
            onChange={(event) => updateParams({ line_id: event.target.value || null })}
            options={[
              { value: "", label: "All lines" },
              ...(linesQuery.data?.items ?? []).map((line) => ({
                value: line.id,
                label: line.name,
              })),
            ]}
          />
        </div>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={() => router.replace("/department")}>
            Reset
          </Button>
        )}
      </FilterBar>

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
          label="Open Escalations"
          value={open_escalations}
          icon={TriangleAlert}
          hint="Escalated line issues"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Target vs Actual"
          description={`${formatDateOnly(dateFrom)} – ${formatDateOnly(dateTo)}`}
        >
          {hasData ? (
            <TargetVsActualChart
              data={daily.map((point) => ({
                label: formatDateOnly(point.date),
                target: Math.round(point.target),
                actual: point.actual,
              }))}
            />
          ) : (
            <EmptyState
              title="No production data in this range"
              description="Adjust the date range or line filter to see target vs actual output."
            />
          )}
        </ChartCard>

        <div className="glass-card rounded-3xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <Package className="h-5 w-5 text-ink" />
            <h3 className="text-lg font-light">Material Usage</h3>
          </div>
          {overview.material_usage.length > 0 ? (
            <DataTable
              columns={materialUsageColumns}
              rows={overview.material_usage}
              rowKey={(row) => row.item_name}
              emptyTitle="No material usage"
              emptyDescription="Material usage will appear here once requests are issued."
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-sand/50 p-6 text-center">
              <p className="text-sm text-muted">No material requests issued in this range</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
