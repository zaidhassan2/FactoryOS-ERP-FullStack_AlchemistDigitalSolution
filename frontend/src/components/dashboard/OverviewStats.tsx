"use client";

import { AlertTriangle, ClipboardCheck, Factory, Package, TrendingDown, Users } from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { ErrorState } from "@/components/ui/ErrorState";
import type { useFactoryOverview } from "@/hooks/useAnalytics";
import { formatNumber, formatPercent } from "@/lib/format";

type OverviewQuery = ReturnType<typeof useFactoryOverview>;

function StatError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="glass-card rounded-2xl p-5">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">{label}</p>
      <ErrorState
        description="This metric failed to load."
        onRetry={onRetry}
        className="px-0 py-4"
      />
    </div>
  );
}

export function OverviewStats({ overview }: { overview: OverviewQuery }) {
  const data = overview.data;
  const retry = () => void overview.refetch();
  const error = overview.error;

  if (error) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {[
          "Production",
          "Efficiency",
          "QC pass rate",
          "Workers present",
          "Orders in progress",
          "Low-stock items",
        ].map((label) => (
          <StatError key={label} label={label} onRetry={retry} />
        ))}
      </div>
    );
  }

  return (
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
        value={formatPercent(data?.production.efficiency_percent)}
        hint="Actual vs target"
        icon={TrendingDown}
        loading={overview.isLoading}
      />
      <StatCard
        label="QC pass rate"
        value={formatPercent(data?.quality.pass_rate)}
        hint={`${formatNumber(data?.quality.inspected_units ?? 0)} units inspected`}
        icon={ClipboardCheck}
        loading={overview.isLoading}
      />
      <StatCard
        label="Workers present"
        value={
          data
            ? `${formatNumber(data.workforce.workers_present)} / ${formatNumber(data.workforce.workers_total)}`
            : "—"
        }
        hint={`${formatNumber(data?.workforce.supervisors_on_shift ?? 0)} supervisors on shift`}
        icon={Users}
        loading={overview.isLoading}
      />
      <StatCard
        label="Orders in progress"
        value={data ? formatNumber(data.orders.in_progress) : "—"}
        hint={`${formatNumber(data?.orders.overdue ?? 0)} overdue · ${formatNumber(data?.orders.due_today ?? 0)} due today`}
        icon={Package}
        loading={overview.isLoading}
      />
      <StatCard
        label="Low-stock items"
        value={data ? formatNumber(data.inventory.low_stock_count) : "—"}
        hint="At or below reorder level"
        icon={AlertTriangle}
        loading={overview.isLoading}
      />
    </div>
  );
}
