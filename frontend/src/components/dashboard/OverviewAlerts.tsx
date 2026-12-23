"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WidgetShell } from "@/components/dashboard/WidgetShell";
import type { useFactoryOverview } from "@/hooks/useAnalytics";

type OverviewQuery = ReturnType<typeof useFactoryOverview>;

export function OverviewAlerts({ overview }: { overview: OverviewQuery }) {
  return (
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
                <div className="flex min-w-0 items-center gap-3">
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
  );
}
