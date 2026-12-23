"use client";

import { useSearchParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/hooks/useAuth";
import { useFactoryReport } from "@/hooks/useAnalytics";
import { useDepartments } from "@/hooks/useOrganization";
import { can } from "@/lib/rbac";
import { todayDateOnly } from "@/lib/dates";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDateOnly } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { TargetVsActualChart } from "@/components/ui/Charts";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterBar } from "@/components/ui/FilterBar";
import { FormField, Input } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { CardSkeleton, TableSkeleton } from "@/components/ui/Skeletons";
import type { FactoryReportResponse } from "@/services/analytics";

const ReportPrintView = dynamic(
  () => import("./PlantReportsPrintView").then((mod) => mod.PlantReportsPrintView),
  { ssr: false, loading: () => null },
);

const PERIOD_TABS: readonly TabItem[] = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
];

type Period = "daily" | "weekly" | "monthly";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function periodLabel(period: Period, start: string): string {
  if (period === "monthly") return start.slice(0, 7);
  if (period === "weekly") return `Week of ${formatDateOnly(start)}`;
  return formatDateOnly(start);
}

const departmentColumns: DataTableColumn<FactoryReportResponse["departments"][number]>[] = [
  {
    key: "department",
    header: "Department",
    render: (row) => <span className="font-light">{row.department_name}</span>,
  },
  {
    key: "target",
    header: "Target",
    render: (row) => <span className="tabular-nums">{formatNumber(row.target)}</span>,
  },
  {
    key: "actual",
    header: "Actual",
    render: (row) => <span className="tabular-nums">{formatNumber(row.actual)}</span>,
  },
  {
    key: "efficiency",
    header: "Efficiency",
    render: (row) => <span className="tabular-nums">{formatPercent(row.efficiency_percent)}</span>,
  },
  {
    key: "pass_rate",
    header: "Pass rate",
    render: (row) => <span className="tabular-nums">{formatPercent(row.pass_rate)}</span>,
  },
  {
    key: "defective",
    header: "Defective",
    render: (row) => <span className="tabular-nums">{formatNumber(row.defective_units)}</span>,
  },
];

const lowStockColumns: DataTableColumn<FactoryReportResponse["low_stock"][number]>[] = [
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
    header: "Reorder level",
    render: (row) => <span className="tabular-nums">{row.reorder_level}</span>,
  },
];

export function PlantReportsPage() {
  const session = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const today = todayDateOnly();
  const [printRequested, setPrintRequested] = useState(false);

  const period = (searchParams.get("period") as Period) || "daily";
  const anchor = searchParams.get("date") ?? today;
  const departmentId = searchParams.get("department_id") ?? "";

  const canExport = session.data ? can(session.data.role, "reports.export") : false;

  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
    const qs = params.toString();
    router.replace(`/plant/reports${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const reportQuery = useFactoryReport({
    period,
    date: anchor,
    department_id: departmentId || undefined,
  });
  const departments = useDepartments();
  const report = reportQuery.data;

  const chartData = useMemo(
    () =>
      (report?.breakdown ?? []).map((row) => ({
        label: periodLabel(period, row.period_start),
        target: Math.round(row.target),
        actual: row.actual,
      })),
    [report?.breakdown, period],
  );

  useEffect(() => {
    if (!printRequested) return;
    const handleAfterPrint = () => setPrintRequested(false);
    window.addEventListener("afterprint", handleAfterPrint);
    const timer = window.setTimeout(() => window.print(), 100);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [printRequested]);

  async function handlePrint() {
    try {
      await import("./PlantReportsPrintView");
      setPrintRequested(true);
    } catch {
      toast.error("Could not prepare the print view.");
    }
  }

  function handleExportCsv() {
    if (!report) return;
    const headers = [
      "Period",
      "Department",
      "Target",
      "Actual",
      "Efficiency %",
      "Pass rate %",
      "Inspected units",
      "Defective units",
      "Defect rate %",
    ];
    const rows: Array<Array<string | number | null>> = report.departments.map((dept) => [
      `${report.date_from} to ${report.date_to}`,
      dept.department_name,
      dept.target,
      dept.actual,
      dept.efficiency_percent,
      dept.pass_rate,
      dept.inspected_units,
      dept.defective_units,
      dept.defect_rate,
    ]);
    rows.push([
      `${report.date_from} to ${report.date_to}`,
      "TOTAL",
      report.totals.target,
      report.totals.actual,
      report.totals.efficiency_percent,
      report.totals.pass_rate,
      report.totals.inspected_units,
      report.totals.defective_units,
      report.totals.defect_rate,
    ]);
    const csv = toCsv(headers, rows);
    downloadCsv(`factory-report-${report.period}-${report.date_from}.csv`, csv);
    toast.success("Report exported as CSV");
  }

  const activeFilterCount = (searchParams.get("date") ? 1 : 0) + (departmentId ? 1 : 0);

  return (
    <>
      <div className="print-hidden space-y-6">
        <PageHeader
          title="Factory reports"
          description="Daily, weekly, and monthly production and quality summaries."
          actions={
            <div className="print-hidden flex flex-wrap items-center gap-2">
              {canExport && (
                <>
                  <Button variant="secondary" size="sm" onClick={handleExportCsv}>
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Export CSV
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handlePrint()}
                    disabled={!report}
                  >
                    <Printer className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Print / Save as PDF
                  </Button>
                </>
              )}
            </div>
          }
        />

        <div className="print-hidden space-y-4">
          <Tabs
            tabs={PERIOD_TABS}
            activeKey={period}
            onChange={(key) => setParam("period", key)}
            ariaLabel="Report period"
            variant="pill"
          />
          <FilterBar
            title="Report filters"
            activeFilterCount={activeFilterCount}
            onReset={() => router.replace("/plant/reports", { scroll: false })}
          >
            <FormField
              label={period === "monthly" ? "Month" : period === "weekly" ? "Week of" : "Date"}
              htmlFor="report-date"
            >
              <Input
                id="report-date"
                type={period === "monthly" ? "month" : "date"}
                value={period === "monthly" ? anchor.slice(0, 7) : anchor}
                onChange={(event) => {
                  const value = event.target.value;
                  setParam("date", period === "monthly" && value ? `${value}-01` : value || null);
                }}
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
        </div>

        {reportQuery.isLoading ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <CardSkeleton />
              <CardSkeleton />
              <CardSkeleton />
              <CardSkeleton />
            </div>
            <TableSkeleton rows={6} />
          </div>
        ) : reportQuery.error ? (
          <div className="glass-card rounded-3xl p-8">
            <ErrorState
              description="Unable to load the factory report."
              onRetry={() => void reportQuery.refetch()}
            />
          </div>
        ) : !report ? (
          <div className="glass-card rounded-3xl p-8">
            <EmptyState
              title="No report data"
              description="No data is available for the selected period."
            />
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-sm text-[#666157]">
              {formatDateOnly(report.date_from)} – {formatDateOnly(report.date_to)} ·{" "}
              {report.period.charAt(0).toUpperCase() + report.period.slice(1)} report
            </p>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Production"
                value={`${formatNumber(report.totals.actual)} / ${formatNumber(report.totals.target)}`}
                hint="Actual / target units"
              />
              <StatCard
                label="Efficiency"
                value={formatPercent(report.totals.efficiency_percent)}
                hint="Actual vs target"
              />
              <StatCard
                label="QC pass rate"
                value={formatPercent(report.totals.pass_rate)}
                hint={`${formatNumber(report.totals.inspected_units)} units inspected`}
              />
              <StatCard
                label="Defective units"
                value={formatNumber(report.totals.defective_units)}
                hint={`${formatNumber(report.totals.low_stock_items)} low-stock items`}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="Production breakdown"
                description={`${report.period} target vs actual`}
              >
                {report.breakdown.some((row) => row.target > 0 || row.actual > 0) ? (
                  <div className="h-64">
                    <TargetVsActualChart data={chartData} />
                  </div>
                ) : (
                  <EmptyState
                    title="No production in this period"
                    description="Adjust the period or department filter."
                  />
                )}
              </ChartCard>

              <div className="glass-card rounded-3xl p-6">
                <h3 className="mb-4 text-lg font-light">Top defect reasons</h3>
                {report.top_defects.length > 0 ? (
                  <ul className="space-y-2">
                    {report.top_defects.map((reason) => (
                      <li
                        key={reason.defect_reason}
                        className="flex items-center justify-between rounded-xl bg-white/50 px-3 py-2 text-sm"
                      >
                        <span className="font-light capitalize">
                          {reason.defect_reason.replace(/_/g, " ")}
                        </span>
                        <span className="tabular-nums text-[#666157]">
                          {formatNumber(reason.defective_units)} units · {reason.inspection_count}{" "}
                          batches
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="No defects recorded"
                    description="No defective units in this period."
                  />
                )}
              </div>
            </div>

            <div className="glass-card rounded-3xl p-6">
              <h3 className="mb-4 text-lg font-light">Department breakdown</h3>
              {report.departments.length > 0 ? (
                <DataTable
                  columns={departmentColumns}
                  rows={report.departments}
                  rowKey={(row) => row.department_id}
                  caption="Per-department report rows"
                />
              ) : (
                <EmptyState
                  title="No department data"
                  description="No departments match the selected filters."
                />
              )}
            </div>

            <div className="glass-card rounded-3xl p-6">
              <h3 className="mb-4 text-lg font-light">Low-stock items</h3>
              {report.low_stock.length > 0 ? (
                <DataTable
                  columns={lowStockColumns}
                  rows={report.low_stock}
                  rowKey={(row) => row.id}
                  caption="Items at or below reorder level"
                />
              ) : (
                <EmptyState
                  title="No shortages"
                  description="All items are above their reorder level."
                />
              )}
            </div>
          </div>
        )}
      </div>
      {printRequested && report && <ReportPrintView report={report} period={period} />}
    </>
  );
}
