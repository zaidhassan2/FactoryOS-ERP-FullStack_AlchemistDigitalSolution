"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Factory,
  Package,
  RefreshCw,
  TrendingDown,
  Users,
} from "lucide-react";
import { useFactoryOverview, useTargetVsActual, useDefectTrend } from "@/hooks/useAnalytics";
import { useInventoryItems } from "@/hooks/useInventory";
import { useDepartmentLineIssues } from "@/hooks/useDepartment";
import { useDepartments } from "@/hooks/useOrganization";
import { todayDateOnly, addDaysDateOnly } from "@/lib/dates";
import { formatDateOnly, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { TargetVsActualChart, DefectTrendChart } from "@/components/ui/Charts";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterBar } from "@/components/ui/FilterBar";
import { Select } from "@/components/ui/Select";
import { FormField, Input } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";
import { CardSkeleton } from "@/components/ui/Skeletons";
import type { AnalyticsDepartmentRow } from "@/services/analytics";
import type { LineIssueWithRelations } from "@/types/domain";

const REFRESH_INTERVAL = 60_000;

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function WidgetShell({
  loading,
  error,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyDescription,
  children,
}: {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  children: React.ReactNode;
}) {
  if (loading) return <CardSkeleton />;
  if (error) {
    return <ErrorState description="This section failed to load." onRetry={onRetry} />;
  }
  if (isEmpty) {
    return <EmptyState title={emptyTitle ?? "Nothing here"} description={emptyDescription} />;
  }
  return <>{children}</>;
}

const deptColumns: DataTableColumn<AnalyticsDepartmentRow>[] = [
  {
    key: "name",
    header: "Department",
    sortable: true,
    render: (row) => (
      <Link
        href={`/orders?department_id=${row.id}`}
        className="focus-ring rounded-md font-light text-[#1A1A1A] underline decoration-[#1A1A1A]/20 underline-offset-4 transition-colors hover:decoration-[#FF4B1F]"
      >
        {row.name}
      </Link>
    ),
  },
  {
    key: "target",
    header: "Target",
    sortable: true,
    render: (row) => <span className="tabular-nums">{formatNumber(row.target)}</span>,
  },
  {
    key: "actual",
    header: "Actual",
    sortable: true,
    render: (row) => <span className="tabular-nums">{formatNumber(row.actual)}</span>,
  },
  {
    key: "efficiency",
    header: "Efficiency",
    sortable: true,
    render: (row) => <span className="tabular-nums">{formatPercent(row.efficiency_percent)}</span>,
  },
  {
    key: "pass_rate",
    header: "Pass rate",
    sortable: true,
    render: (row) => <span className="tabular-nums">{formatPercent(row.pass_rate)}</span>,
  },
  {
    key: "open_issues",
    header: "Open issues",
    sortable: true,
    render: (row) => <span className="tabular-nums">{row.open_issues}</span>,
  },
];

export function PlantDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const today = todayDateOnly();
  const date = searchParams.get("date") ?? today;
  const departmentId = searchParams.get("department_id") ?? "";

  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
    const qs = params.toString();
    router.replace(`/plant${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const overviewParams = { date, department_id: departmentId || undefined };
  const overview = useFactoryOverview(overviewParams, REFRESH_INTERVAL);
  const chartFrom = addDaysDateOnly(date, -6);
  const chartParams = {
    date_from: chartFrom,
    date_to: date,
    department_id: departmentId || undefined,
  };
  const targetVsActual = useTargetVsActual(chartParams);
  const defectTrend = useDefectTrend({ ...chartParams });
  const lowStock = useInventoryItems({
    page_size: 5,
    low_stock: true,
    item_type: undefined,
  });
  const escalatedIssues = useDepartmentLineIssues({
    status: "open",
    escalated: true,
    page_size: 5,
  });
  const departments = useDepartments();

  const [deptSort, setDeptSort] = useState<{ key: string; order: "asc" | "desc" } | null>(null);

  const sortedDepartments = useMemo(() => {
    const rows = overview.data?.departments ?? [];
    if (!deptSort) return rows;
    const dir = deptSort.order === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = a[deptSort.key as keyof AnalyticsDepartmentRow];
      const bv = b[deptSort.key as keyof AnalyticsDepartmentRow];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av ?? "").localeCompare(String(bv ?? "")) * dir;
    });
  }, [overview.data?.departments, deptSort]);

  const activeFilterCount = (searchParams.get("date") ? 1 : 0) + (departmentId ? 1 : 0);
  const data = overview.data;
  const updatedAt = overview.dataUpdatedAt
    ? new Date(overview.dataUpdatedAt).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today’s Factory Overview"
        description={`Factory-wide production, quality, and workforce status for ${formatDateOnly(date)}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {updatedAt && <span className="text-xs text-[#666157]">Last updated {updatedAt}</span>}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void overview.refetch()}
              loading={overview.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      <FilterBar
        title="Overview filters"
        activeFilterCount={activeFilterCount}
        onReset={() => router.replace("/plant", { scroll: false })}
      >
        <FormField label="Date" htmlFor="plant-date">
          <Input
            id="plant-date"
            type="date"
            value={date}
            onChange={(event) => setParam("date", event.target.value || null)}
            className="sm:w-44"
          />
        </FormField>
        <div className="w-full sm:w-56">
          <Select
            label="Department"
            hideLabel
            value={departmentId}
            onChange={(event) => setParam("department_id", event.target.value)}
            options={[
              { value: "", label: "All departments" },
              ...(departments.data ?? []).map((dept) => ({
                value: dept.id,
                label: dept.name,
              })),
            ]}
          />
        </div>
      </FilterBar>

      {/* Row 1 — headline stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="Production"
          value={
            data
              ? `${formatNumber(data.production.actual)} / ${formatNumber(data.production.target)}`
              : "—"
          }
          hint="Actual / target units"
          icon={Factory}
          loading={overview.isLoading}
        />
        <StatCard
          label="Efficiency"
          value={data ? formatPercent(data.production.efficiency_percent) : "—"}
          hint="Actual vs target"
          icon={TrendingDown}
          loading={overview.isLoading}
        />
        <StatCard
          label="QC pass rate"
          value={data ? formatPercent(data.quality.pass_rate) : "—"}
          hint={`${formatNumber(data?.quality.inspected_units ?? 0)} units inspected`}
          icon={ClipboardCheck}
          loading={overview.isLoading}
        />
        <StatCard
          label="Workers present"
          value={data ? `${data.workforce.workers_present} / ${data.workforce.workers_total}` : "—"}
          hint={`${data?.workforce.supervisors_on_shift ?? 0} supervisors on shift`}
          icon={Users}
          loading={overview.isLoading}
        />
        <StatCard
          label="Orders in progress"
          value={data ? data.orders.in_progress : "—"}
          hint={`${data?.orders.overdue ?? 0} overdue · ${data?.orders.due_today ?? 0} due today`}
          icon={Package}
          loading={overview.isLoading}
        />
        <StatCard
          label="Low-stock items"
          value={data ? data.inventory.low_stock_count : "—"}
          hint="At or below reorder level"
          icon={AlertTriangle}
          loading={overview.isLoading}
        />
      </div>

      {/* Row 2 — charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Target vs Actual"
          description={`Last 7 days ending ${formatDateOnly(date)}`}
        >
          <WidgetShell
            loading={targetVsActual.isLoading}
            error={targetVsActual.error}
            onRetry={() => void targetVsActual.refetch()}
            isEmpty={!(targetVsActual.data?.items ?? []).some((p) => p.target > 0 || p.actual > 0)}
            emptyTitle="No production data"
            emptyDescription="No target or actual output in this period."
          >
            <div className="h-64">
              <TargetVsActualChart
                data={(targetVsActual.data?.items ?? []).map((p) => ({
                  label: formatDateOnly(p.date),
                  target: Math.round(p.target),
                  actual: p.actual,
                }))}
              />
            </div>
          </WidgetShell>
        </ChartCard>

        <ChartCard
          title="Defect Trend"
          description="Defective units per day, latest inspection per batch"
        >
          <WidgetShell
            loading={defectTrend.isLoading}
            error={defectTrend.error}
            onRetry={() => void defectTrend.refetch()}
            isEmpty={!(defectTrend.data?.items ?? []).some((p) => p.defective_units > 0)}
            emptyTitle="No defects recorded"
            emptyDescription="No defective units in this period."
          >
            <div className="h-64">
              <DefectTrendChart
                data={(defectTrend.data?.items ?? []).map((p) => ({
                  ...p,
                  defect_rate: p.defect_rate ?? 0,
                }))}
              />
            </div>
          </WidgetShell>
          {(defectTrend.data?.top_defects.length ?? 0) > 0 && (
            <div className="mt-4 border-t border-sand/40 pt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
                Top defect reasons
              </p>
              <ul className="space-y-1.5">
                {(defectTrend.data?.top_defects ?? []).slice(0, 5).map((reason) => (
                  <li
                    key={reason.defect_reason}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="font-light capitalize">
                      {reason.defect_reason.replace(/_/g, " ")}
                    </span>
                    <span className="tabular-nums text-[#666157]">
                      {formatNumber(reason.defective_units)} units
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>
      </div>

      {/* Row 3 — department performance */}
      <div className="glass-card rounded-3xl p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-lg font-light">Department performance</h3>
          <span className="text-xs text-[#666157]">{formatDateOnly(date)}</span>
        </div>
        <WidgetShell
          loading={overview.isLoading}
          error={overview.error}
          onRetry={() => void overview.refetch()}
          isEmpty={(overview.data?.departments.length ?? 0) === 0}
          emptyTitle="No departments"
          emptyDescription="Departments will appear once configured."
        >
          <DataTable
            columns={deptColumns}
            rows={sortedDepartments}
            rowKey={(row) => row.id}
            sort={deptSort}
            onSortChange={(key) =>
              setDeptSort((prev) =>
                prev?.key === key
                  ? { key, order: prev.order === "asc" ? "desc" : "asc" }
                  : { key, order: "asc" },
              )
            }
            caption="Department performance"
          />
        </WidgetShell>
      </div>

      {/* Row 4 — alerts */}
      <div className="glass-card rounded-3xl p-6">
        <h3 className="mb-4 text-lg font-light">Active alerts</h3>
        <WidgetShell
          loading={overview.isLoading}
          error={overview.error}
          onRetry={() => void overview.refetch()}
          isEmpty={(overview.data?.alerts.length ?? 0) === 0}
          emptyTitle="No active alerts"
          emptyDescription="Overdue orders, low stock, critical issues, and rework backlog will appear here."
        >
          <ul className="space-y-2">
            {(overview.data?.alerts ?? []).map((alert) => (
              <li key={alert.kind}>
                <Link
                  href={alert.link}
                  className="focus-ring flex items-center justify-between gap-3 rounded-2xl border border-sand/40 bg-white/50 px-4 py-3 transition-colors hover:bg-white/80"
                >
                  <div className="flex items-center gap-3">
                    <StatusBadge status={alert.severity} />
                    <span className="text-sm font-light">{alert.message}</span>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#666157]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </WidgetShell>
      </div>

      {/* Row 5 — shortage + escalated issues */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-light">Inventory shortages</h3>
            <Link
              href="/plant/reports"
              className="text-xs text-[#666157] underline underline-offset-4 hover:text-[#1A1A1A]"
            >
              View reports
            </Link>
          </div>
          <WidgetShell
            loading={lowStock.isLoading}
            error={lowStock.error}
            onRetry={() => void lowStock.refetch()}
            isEmpty={(lowStock.data?.items.length ?? 0) === 0}
            emptyTitle="No shortages"
            emptyDescription="All items are above their reorder level."
          >
            <DataTable
              columns={[
                {
                  key: "name",
                  header: "Item",
                  render: (row) => (
                    <div>
                      <p className="font-light">{row.name}</p>
                      <p className="text-xs text-[#666157]">{row.code}</p>
                    </div>
                  ),
                },
                {
                  key: "on_hand",
                  header: "On hand",
                  render: (row) => <span className="tabular-nums">{row.quantity_on_hand}</span>,
                },
                {
                  key: "reorder",
                  header: "Reorder",
                  render: (row) => <span className="tabular-nums">{row.reorder_level}</span>,
                },
              ]}
              rows={lowStock.data?.items ?? []}
              rowKey={(row) => row.id}
              caption="Low stock items"
            />
          </WidgetShell>
        </div>

        <div className="glass-card rounded-3xl p-6">
          <h3 className="mb-4 text-lg font-light">Escalated issues</h3>
          <WidgetShell
            loading={escalatedIssues.isLoading}
            error={escalatedIssues.error}
            onRetry={() => void escalatedIssues.refetch()}
            isEmpty={(escalatedIssues.data?.items.length ?? 0) === 0}
            emptyTitle="No escalated issues"
            emptyDescription="Escalated line issues across the factory will appear here."
          >
            <ul className="space-y-2">
              {(escalatedIssues.data?.items ?? []).map((issue: LineIssueWithRelations) => (
                <li
                  key={issue.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-sand/40 bg-white/50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-light">
                      {issue.title ?? issue.issue_type.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-[#666157]">
                      {issue.line_name} · {formatDateTime(issue.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={issue.severity} />
                </li>
              ))}
            </ul>
          </WidgetShell>
        </div>
      </div>
    </div>
  );
}
