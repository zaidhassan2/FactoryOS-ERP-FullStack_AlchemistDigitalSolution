"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pencil, Plus, RotateCcw, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useProductionLines, useDepartments } from "@/hooks/useOrganization";
import { useUpdateLine } from "@/hooks/useAdmin";
import { formatNumber } from "@/lib/format";
import { ProductionLineFormModal } from "./ProductionLineFormModal";
import type { ProductionLineWithRelations } from "@/types/domain";

interface StatusTarget {
  line: ProductionLineWithRelations;
  nextActive: boolean;
}

function formatShiftPattern(pattern: string): string {
  if (!pattern) return "—";
  return `${pattern.charAt(0).toUpperCase()}${pattern.slice(1)} shift`;
}

export function LinesTab() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const departmentId = searchParams.get("department_id") ?? "";
  const departments = useDepartments(true);
  const query = useProductionLines({
    department_id: departmentId || undefined,
    include_inactive: true,
  });
  const updateLine = useUpdateLine();
  const [createOpen, setCreateOpen] = useState(false);
  const [editLine, setEditLine] = useState<ProductionLineWithRelations | null>(null);
  const [statusTarget, setStatusTarget] = useState<StatusTarget | null>(null);

  const rows = query.data ?? [];

  function setDepartment(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value) params.delete("department_id");
    else params.set("department_id", value);
    params.delete("page");
    const qs = params.toString();
    router.replace(`/admin/organization${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  function confirmStatusChange() {
    if (!statusTarget) return;
    updateLine.mutate(
      {
        id: statusTarget.line.id,
        payload: { is_active: statusTarget.nextActive },
      },
      {
        onSuccess: () => {
          setStatusTarget(null);
          updateLine.reset();
        },
      },
    );
  }

  const columns: DataTableColumn<ProductionLineWithRelations>[] = [
    {
      key: "name",
      header: "Line",
      render: (row) => <span className="font-normal">{row.name}</span>,
    },
    {
      key: "code",
      header: "Code",
      render: (row) => <span className="font-mono text-xs">{row.code}</span>,
    },
    {
      key: "department",
      header: "Department",
      render: (row) => <span>{row.department_name || "—"}</span>,
    },
    {
      key: "supervisor",
      header: "Supervisor",
      render: (row) => <span>{row.supervisor_name ?? "—"}</span>,
    },
    {
      key: "shift_pattern",
      header: "Shift pattern",
      render: (row) => (
        <span className="whitespace-nowrap">{formatShiftPattern(row.shift_pattern)}</span>
      ),
    },
    {
      key: "worker_count",
      header: "Workers",
      align: "right",
      render: (row) => <span className="tabular-nums">{formatNumber(row.worker_count)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.is_active ? "active" : "inactive"} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1">
          <Button variant="secondary" size="sm" onClick={() => setEditLine(row)}>
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Edit
          </Button>
          {row.is_active ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStatusTarget({ line: row, nextActive: false })}
            >
              <ShieldOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Deactivate
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setStatusTarget({ line: row, nextActive: true })}
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Reactivate
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <FilterBar
        title="Line filters"
        activeFilterCount={departmentId ? 1 : 0}
        onReset={() => setDepartment("")}
      >
        <div className="w-full sm:w-56">
          <Select
            label="Department"
            hideLabel
            id="lines-department-filter"
            value={departmentId}
            onChange={(event) => setDepartment(event.target.value)}
            options={[
              { value: "", label: "All departments" },
              ...(departments.data ?? []).map((department) => ({
                value: department.id,
                label:
                  department.is_active === false
                    ? `${department.name} (inactive)`
                    : department.name,
              })),
            ]}
          />
        </div>
      </FilterBar>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-light text-[#666157]">
          {query.data ? `${formatNumber(rows.length)} production lines` : "Loading lines…"}
        </p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Add line
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        caption="Production lines"
        emptyTitle={departmentId ? "No lines in this department" : "No production lines yet"}
        emptyDescription={
          departmentId
            ? "Choose another department or add a new line to this one."
            : "Add a line and assign a supervisor from the same department."
        }
        emptyAction={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            Add line
          </Button>
        }
      />

      <ProductionLineFormModal
        open={createOpen}
        mode="create"
        defaultDepartmentId={departmentId || undefined}
        onClose={() => setCreateOpen(false)}
      />
      {editLine && (
        <ProductionLineFormModal
          open
          mode="edit"
          line={editLine}
          onClose={() => setEditLine(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => {
          if (!updateLine.isPending) setStatusTarget(null);
        }}
        onConfirm={confirmStatusChange}
        title={
          statusTarget?.nextActive
            ? `Reactivate ${statusTarget.line.name}?`
            : `Deactivate ${statusTarget?.line.name ?? "line"}?`
        }
        description={
          statusTarget?.nextActive
            ? "The line becomes available again for assignments and new orders."
            : "Deactivation is blocked while the line has open assignments or open orders. Historical records remain available."
        }
        confirmLabel={statusTarget?.nextActive ? "Reactivate line" : "Deactivate line"}
        destructive={!statusTarget?.nextActive}
        pending={updateLine.isPending}
      />
    </div>
  );
}
