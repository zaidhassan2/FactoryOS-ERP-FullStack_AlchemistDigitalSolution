"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { WidgetShell } from "@/components/dashboard/WidgetShell";
import type { useFactoryOverview } from "@/hooks/useAnalytics";
import type { AnalyticsDepartmentRow } from "@/services/analytics";
import { formatNumber, formatPercent, formatPlantDate } from "@/lib/format";

type OverviewQuery = ReturnType<typeof useFactoryOverview>;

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
    render: (row) => <span className="tabular-nums">{formatNumber(row.open_issues)}</span>,
  },
];

export function DepartmentPerformance({
  overview,
  date,
}: {
  overview: OverviewQuery;
  date: string;
}) {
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

  return (
    <div className="glass-card rounded-3xl p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-light">Department performance</h3>
        <span className="text-xs text-[#666157]">{formatPlantDate(date)}</span>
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
  );
}
