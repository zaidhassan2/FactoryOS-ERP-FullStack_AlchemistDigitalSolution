"use client";

import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { formatDateOnly } from "@/lib/utils";
import { formatNumber, formatPercent } from "@/lib/format";
import type { FactoryReportResponse } from "@/services/analytics";

type DepartmentRow = FactoryReportResponse["departments"][number];
type DefectRow = FactoryReportResponse["top_defects"][number];
type LowStockRow = FactoryReportResponse["low_stock"][number];

const departmentColumns: DataTableColumn<DepartmentRow>[] = [
  {
    key: "department",
    header: "Department",
    render: (row) => row.department_name,
  },
  {
    key: "target",
    header: "Target",
    align: "right",
    render: (row) => formatNumber(row.target),
  },
  {
    key: "actual",
    header: "Actual",
    align: "right",
    render: (row) => formatNumber(row.actual),
  },
  {
    key: "efficiency",
    header: "Efficiency",
    align: "right",
    render: (row) => formatPercent(row.efficiency_percent),
  },
  {
    key: "pass_rate",
    header: "Pass rate",
    align: "right",
    render: (row) => formatPercent(row.pass_rate),
  },
  {
    key: "defective",
    header: "Defective",
    align: "right",
    render: (row) => formatNumber(row.defective_units),
  },
];

const defectColumns: DataTableColumn<DefectRow>[] = [
  {
    key: "reason",
    header: "Defect reason",
    render: (row) => row.defect_reason.replace(/_/g, " "),
  },
  {
    key: "units",
    header: "Defective units",
    align: "right",
    render: (row) => formatNumber(row.defective_units),
  },
  {
    key: "inspections",
    header: "Inspections",
    align: "right",
    render: (row) => formatNumber(row.inspection_count),
  },
];

const lowStockColumns: DataTableColumn<LowStockRow>[] = [
  {
    key: "item",
    header: "Item",
    render: (row) => `${row.name} (${row.code})`,
  },
  {
    key: "on_hand",
    header: "On hand",
    align: "right",
    render: (row) => formatNumber(row.quantity_on_hand),
  },
  {
    key: "reorder",
    header: "Reorder level",
    align: "right",
    render: (row) => formatNumber(row.reorder_level),
  },
];

interface PlantReportsPrintViewProps {
  report: FactoryReportResponse;
  period: string;
}

export function PlantReportsPrintView({ report, period }: PlantReportsPrintViewProps) {
  return (
    <div className="hidden space-y-6 text-[#1A1A1A] print:block">
      <header className="border-b border-[#D8D2C4] pb-4">
        <p className="text-xs uppercase tracking-[0.12em] text-[#666157]">FactoryOS</p>
        <h1 className="mt-1 text-2xl font-light">Factory report</h1>
        <p className="mt-1 text-sm text-[#666157]">
          {formatDateOnly(report.date_from)} – {formatDateOnly(report.date_to)} ·{" "}
          {period.charAt(0).toUpperCase() + period.slice(1)} report
        </p>
      </header>

      <section aria-label="Report summary" className="grid grid-cols-4 gap-4">
        <div>
          <p className="text-xs text-[#666157]">Production</p>
          <p className="mt-1 text-lg font-light tabular-nums">
            {formatNumber(report.totals.actual)} / {formatNumber(report.totals.target)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#666157]">Efficiency</p>
          <p className="mt-1 text-lg font-light tabular-nums">
            {formatPercent(report.totals.efficiency_percent)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#666157]">QC pass rate</p>
          <p className="mt-1 text-lg font-light tabular-nums">
            {formatPercent(report.totals.pass_rate)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#666157]">Defective units</p>
          <p className="mt-1 text-lg font-light tabular-nums">
            {formatNumber(report.totals.defective_units)}
          </p>
        </div>
      </section>

      <section aria-labelledby="print-departments-heading">
        <h2 id="print-departments-heading" className="mb-2 text-base font-normal">
          Department breakdown
        </h2>
        {report.departments.length > 0 ? (
          <DataTable
            columns={departmentColumns}
            rows={report.departments}
            rowKey={(row) => row.department_id}
            caption="Per-department report rows"
          />
        ) : (
          <p className="text-sm text-[#666157]">No department data for this period.</p>
        )}
      </section>

      <section aria-labelledby="print-defects-heading">
        <h2 id="print-defects-heading" className="mb-2 text-base font-normal">
          Top defect reasons
        </h2>
        {report.top_defects.length > 0 ? (
          <DataTable
            columns={defectColumns}
            rows={report.top_defects}
            rowKey={(row) => row.defect_reason}
            caption="Top defect reasons"
          />
        ) : (
          <p className="text-sm text-[#666157]">No defects recorded in this period.</p>
        )}
      </section>

      <section aria-labelledby="print-low-stock-heading">
        <h2 id="print-low-stock-heading" className="mb-2 text-base font-normal">
          Low-stock items
        </h2>
        {report.low_stock.length > 0 ? (
          <DataTable
            columns={lowStockColumns}
            rows={report.low_stock}
            rowKey={(row) => row.id}
            caption="Items at or below reorder level"
          />
        ) : (
          <p className="text-sm text-[#666157]">All items are above their reorder level.</p>
        )}
      </section>
    </div>
  );
}
