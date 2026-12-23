"use client";

import type { useFactoryOverview } from "@/hooks/useAnalytics";
import { addDaysDateOnly } from "@/lib/dates";
import { OverviewStats } from "@/components/dashboard/OverviewStats";
import { OverviewCharts } from "@/components/dashboard/OverviewCharts";
import { DepartmentPerformance } from "@/components/dashboard/DepartmentPerformance";
import { OverviewAlerts } from "@/components/dashboard/OverviewAlerts";
import { InventoryShortages } from "@/components/dashboard/OverviewShortages";
import { EscalatedIssues } from "@/components/dashboard/EscalatedIssues";

type OverviewQuery = ReturnType<typeof useFactoryOverview>;

interface FactoryOverviewWidgetsProps {
  date: string;
  departmentId?: string;
  overview: OverviewQuery;
}

export function FactoryOverviewWidgets({
  date,
  departmentId,
  overview,
}: FactoryOverviewWidgetsProps) {
  return (
    <>
      <OverviewStats overview={overview} />
      <OverviewCharts
        date={date}
        chartFrom={addDaysDateOnly(date, -6)}
        departmentId={departmentId}
      />
      <DepartmentPerformance overview={overview} date={date} />
      <OverviewAlerts overview={overview} />
      <div className="grid gap-6 lg:grid-cols-2">
        <InventoryShortages />
        <EscalatedIssues />
      </div>
    </>
  );
}
