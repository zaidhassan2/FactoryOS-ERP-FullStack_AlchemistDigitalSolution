"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useFactoryOverview } from "@/hooks/useAnalytics";
import { useDepartments } from "@/hooks/useOrganization";
import { todayDateOnly } from "@/lib/dates";
import { formatPlantDate, formatPlantTime } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterBar } from "@/components/ui/FilterBar";
import { Select } from "@/components/ui/Select";
import { FormField, Input } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";
import { FactoryOverviewWidgets } from "@/components/dashboard/FactoryOverviewWidgets";

const REFRESH_INTERVAL = 60_000;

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

  const overview = useFactoryOverview(
    { date, department_id: departmentId || undefined },
    REFRESH_INTERVAL,
  );
  const departments = useDepartments();
  const activeFilterCount = (searchParams.get("date") ? 1 : 0) + (departmentId ? 1 : 0);
  const updatedAt = overview.dataUpdatedAt ? formatPlantTime(overview.dataUpdatedAt) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today’s Factory Overview"
        description={`Factory-wide production, quality, and workforce status for ${formatPlantDate(date)}.`}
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

      <FactoryOverviewWidgets
        date={date}
        departmentId={departmentId || undefined}
        overview={overview}
      />
    </div>
  );
}
