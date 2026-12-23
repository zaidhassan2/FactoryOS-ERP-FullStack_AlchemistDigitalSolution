"use client";

import { useDefectTrend, useTargetVsActual } from "@/hooks/useAnalytics";
import { formatNumber, formatPlantDate } from "@/lib/format";
import { ChartCard } from "@/components/ui/ChartCard";
import { WidgetShell } from "@/components/dashboard/WidgetShell";
import { TargetVsActualChart, DefectTrendChart } from "@/components/ui/Charts";

interface OverviewChartsProps {
  date: string;
  chartFrom: string;
  departmentId?: string;
}

export function OverviewCharts({ date, chartFrom, departmentId }: OverviewChartsProps) {
  const chartParams = {
    date_from: chartFrom,
    date_to: date,
    department_id: departmentId || undefined,
  };
  const targetVsActual = useTargetVsActual(chartParams);
  const defectTrend = useDefectTrend(chartParams);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ChartCard
        title="Target vs Actual"
        description={`Last 7 days ending ${formatPlantDate(date)}`}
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
                label: formatPlantDate(p.date),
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
  );
}
