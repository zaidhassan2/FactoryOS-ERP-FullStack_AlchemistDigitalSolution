"use client";

import { useSession } from "@/hooks/useAuth";
import { useLineTeam, useSupervisorLines } from "@/hooks/useSupervisor";
import { useUrlParams } from "@/hooks/useUrlParams";
import { todayDateOnly } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatShift } from "@/lib/utils";
import type { LineTeamResponse } from "@/types/api";

type TeamRow = LineTeamResponse["items"][number];
const columns: DataTableColumn<TeamRow>[] = [
  {
    key: "name",
    header: "Worker",
    render: (row) => (
      <div>
        <p className="font-normal">{row.full_name}</p>
        <p className="text-xs text-[#666157]">{row.role.replace(/_/g, " ")}</p>
      </div>
    ),
  },
  { key: "shift", header: "Shift", render: (row) => formatShift(row.shift) },
  {
    key: "attendance",
    header: "Attendance",
    render: (row) => <StatusBadge status={row.attendance_status} />,
  },
  {
    key: "clock",
    header: "Clock times",
    render: (row) => (
      <span className="text-xs">
        {row.clock_in ? formatDateTime(row.clock_in) : "Not clocked in"}
        {row.clock_out ? ` · Out ${formatDateTime(row.clock_out)}` : ""}
      </span>
    ),
  },
];

export function SupervisorTeamPage() {
  const user = useSession().data;
  const linesQuery = useSupervisorLines();
  const lineId = user?.line_id ?? linesQuery.data?.items[0]?.id ?? "";
  const { searchParams, setParams } = useUrlParams();
  const shiftParam = searchParams.get("shift") ?? "";
  const shift = ["morning", "evening", "night"].includes(shiftParam) ? shiftParam : "";
  const query = useLineTeam(lineId, todayDateOnly(), shift || undefined, {
    enabled: Boolean(lineId),
  });
  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description="Workers assigned to your line and today's attendance status."
        actions={
          <Select
            hideLabel
            label="Filter by shift"
            id="team-shift"
            value={shift}
            onChange={(event) => setParams({ shift: event.target.value || undefined })}
            options={[
              { value: "", label: "All shifts" },
              { value: "morning", label: "Morning" },
              { value: "evening", label: "Evening" },
              { value: "night", label: "Night" },
            ]}
          />
        }
      />
      <DataTable
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.user_id}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        emptyTitle="No team members found"
        emptyDescription="Workers assigned to this line will appear here."
        caption="Supervisor line team"
      />
    </div>
  );
}
