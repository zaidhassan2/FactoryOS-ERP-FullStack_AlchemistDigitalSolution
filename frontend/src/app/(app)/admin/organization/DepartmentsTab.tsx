"use client";

import { useState } from "react";
import { Plus, RotateCcw, ShieldOff, Pencil } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useDepartments } from "@/hooks/useOrganization";
import { useUpdateDepartment } from "@/hooks/useAdmin";
import { formatNumber } from "@/lib/format";
import { DepartmentFormModal } from "./DepartmentFormModal";
import type { DepartmentWithRelations } from "@/types/domain";

interface StatusTarget {
  department: DepartmentWithRelations;
  nextActive: boolean;
}

export function DepartmentsTab() {
  const query = useDepartments(true);
  const updateDepartment = useUpdateDepartment();
  const [createOpen, setCreateOpen] = useState(false);
  const [editDepartment, setEditDepartment] = useState<DepartmentWithRelations | null>(null);
  const [statusTarget, setStatusTarget] = useState<StatusTarget | null>(null);

  const rows = query.data ?? [];

  function confirmStatusChange() {
    if (!statusTarget) return;
    updateDepartment.mutate(
      {
        id: statusTarget.department.id,
        payload: { is_active: statusTarget.nextActive },
      },
      {
        onSuccess: () => {
          setStatusTarget(null);
          updateDepartment.reset();
        },
      },
    );
  }

  const columns: DataTableColumn<DepartmentWithRelations>[] = [
    {
      key: "name",
      header: "Department",
      render: (row) => <span className="font-normal">{row.name}</span>,
    },
    {
      key: "code",
      header: "Code",
      render: (row) => <span className="font-mono text-xs">{row.code}</span>,
    },
    {
      key: "head",
      header: "Head",
      render: (row) => <span>{row.head_user?.full_name ?? "—"}</span>,
    },
    {
      key: "line_count",
      header: "Lines",
      align: "right",
      render: (row) => <span className="tabular-nums">{formatNumber(row.line_count)}</span>,
    },
    {
      key: "active_order_count",
      header: "Open orders",
      align: "right",
      render: (row) => <span className="tabular-nums">{formatNumber(row.active_order_count)}</span>,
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
          <Button variant="secondary" size="sm" onClick={() => setEditDepartment(row)}>
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Edit
          </Button>
          {row.is_active ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStatusTarget({ department: row, nextActive: false })}
            >
              <ShieldOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Deactivate
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setStatusTarget({ department: row, nextActive: true })}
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-light text-[#666157]">
          {query.data ? `${formatNumber(rows.length)} departments` : "Loading departments…"}
        </p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Add department
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        caption="Departments"
        emptyTitle="No departments yet"
        emptyDescription="Create the first department to start configuring production lines and SKUs."
        emptyAction={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            Add department
          </Button>
        }
      />

      <DepartmentFormModal open={createOpen} mode="create" onClose={() => setCreateOpen(false)} />
      {editDepartment && (
        <DepartmentFormModal
          open
          mode="edit"
          department={editDepartment}
          onClose={() => setEditDepartment(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => {
          if (!updateDepartment.isPending) setStatusTarget(null);
        }}
        onConfirm={confirmStatusChange}
        title={
          statusTarget?.nextActive
            ? `Reactivate ${statusTarget.department.name}?`
            : `Deactivate ${statusTarget?.department.name ?? "department"}?`
        }
        description={
          statusTarget?.nextActive
            ? "The department becomes available again for new users, lines, and SKUs."
            : "Deactivation is blocked while the department has active users, active production lines, or open orders. Historical records remain available."
        }
        confirmLabel={statusTarget?.nextActive ? "Reactivate department" : "Deactivate department"}
        destructive={!statusTarget?.nextActive}
        pending={updateDepartment.isPending}
      />
    </div>
  );
}
