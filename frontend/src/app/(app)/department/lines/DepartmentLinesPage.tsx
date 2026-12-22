"use client";

import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useSession } from "@/hooks/useAuth";
import {
  useDepartmentLines,
  useDepartmentPeople,
  useDepartmentLineIssues,
  useResolveLineIssue,
  useUpdateUserAssignment,
} from "@/hooks/useDepartment";
import { todayDateOnly } from "@/lib/dates";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { FormField } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/lib/utils";
import type {
  DepartmentPeopleResponse,
  DepartmentLineIssueListQuery,
} from "@/services/department";
import type { LineIssueWithRelations, ProductionLineWithRelations } from "@/types/domain";

const TABS = [
  { key: "lines", label: "Lines & People" },
  { key: "shifts", label: "Shifts" },
  { key: "escalations", label: "Escalations" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function DepartmentLinesPage() {
  const session = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = session.data;
  const departmentId = user?.department_id;
  const date = todayDateOnly();

  const tab = (searchParams.get("tab") as TabKey) || "lines";

  const setTab = (newTab: TabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", newTab);
    router.push(`/department/lines?${params.toString()}`);
  };

  const linesQuery = useDepartmentLines(departmentId ?? undefined);
  const peopleQuery = useDepartmentPeople(departmentId ?? undefined, { date });
  const issuesQuery = useDepartmentLineIssues({
    status: "open",
    line_id: undefined,
  } as DepartmentLineIssueListQuery);

  const resolveMutation = useResolveLineIssue();
  const updateAssignmentMutation = useUpdateUserAssignment();

  const [selectedIssue, setSelectedIssue] = useState<LineIssueWithRelations | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [selectedUser, setSelectedUser] = useState<DepartmentPeopleResponse["items"][number] | null>(
    null,
  );
  const [newLineId, setNewLineId] = useState("");
  const [newShift, setNewShift] = useState("");

  const lines = linesQuery.data?.items ?? [];
  const people = peopleQuery.data?.items ?? [];
  const issues = issuesQuery.data?.items ?? [];

  const handleResolveIssue = async () => {
    if (!selectedIssue || !resolutionNote.trim()) return;
    await resolveMutation.mutateAsync({
      id: selectedIssue.id,
      resolution_note: resolutionNote.trim(),
    });
    setSelectedIssue(null);
    setResolutionNote("");
  };

  const handleUpdateAssignment = async () => {
    if (!selectedUser) return;
    const payload: { line_id?: string | null; shift?: string | null } = {};
    if (newLineId) payload.line_id = newLineId;
    if (newShift) payload.shift = newShift;
    if (Object.keys(payload).length === 0) return;

    await updateAssignmentMutation.mutateAsync({
      userId: selectedUser.user.id,
      ...payload,
    });
    setSelectedUser(null);
    setNewLineId("");
    setNewShift("");
  };

  const peopleColumns: DataTableColumn<DepartmentPeopleResponse["items"][number]>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => <span className="font-light">{row.user.full_name}</span>,
    },
    {
      key: "role",
      header: "Role",
      render: (row) => <span className="text-sm">{row.user.role}</span>,
    },
    {
      key: "line",
      header: "Line",
      render: (row) => <span className="text-sm">{row.line?.name ?? "—"}</span>,
    },
    {
      key: "shift",
      header: "Shift",
      render: (row) => <span className="text-sm">{row.user.shift ?? "—"}</span>,
    },
    {
      key: "attendance",
      header: "Attendance",
      render: (row) => (
        <StatusBadge
          status={
            row.attendance_status === "present"
              ? "approved"
              : row.attendance_status === "clocked_in"
                ? "submitted"
                : "pending"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setSelectedUser(row);
            setNewLineId(row.user.line_id ?? "");
            setNewShift(row.user.shift ?? "");
          }}
        >
          Reassign
        </Button>
      ),
    },
  ];

  const linesColumns: DataTableColumn<ProductionLineWithRelations>[] = [
    {
      key: "name",
      header: "Line",
      render: (row) => <span className="font-light">{row.name}</span>,
    },
    {
      key: "supervisor",
      header: "Supervisor",
      render: (row) => <span className="text-sm">{row.supervisor_name ?? "—"}</span>,
    },
    {
      key: "workers",
      header: "Workers",
      render: (row) => <span className="tabular-nums">{row.worker_count}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.is_active ? "approved" : "pending"} />,
    },
  ];

  const issuesColumns: DataTableColumn<LineIssueWithRelations>[] = [
    {
      key: "title",
      header: "Issue",
      render: (row) => (
        <div>
          <p className="font-light">{row.title ?? row.issue_type}</p>
          <p className="text-xs text-muted">{row.line_name}</p>
        </div>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      render: (row) => <StatusBadge status={row.severity === "high" ? "rejected" : "submitted"} />,
    },
    {
      key: "reported",
      header: "Reported",
      render: (row) => (
        <span className="text-xs">{formatDateTime(row.created_at)}</span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setSelectedIssue(row);
            setResolutionNote("");
          }}
        >
          Resolve
        </Button>
      ),
    },
  ];

  if (session.isLoading || linesQuery.isLoading || peopleQuery.isLoading || issuesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Lines & People" description="Manage production lines, staff, and issues." />
        <div className="glass-card rounded-3xl p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-4 w-1/4 rounded bg-sand/30" />
            <div className="h-4 w-1/2 rounded bg-sand/30" />
            <div className="h-4 w-1/3 rounded bg-sand/30" />
          </div>
        </div>
      </div>
    );
  }

  if (linesQuery.error || peopleQuery.error || issuesQuery.error) {
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState
          description="Unable to load department data."
          onRetry={() => {
            void linesQuery.refetch();
            void peopleQuery.refetch();
            void issuesQuery.refetch();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lines & People"
        description="Manage production lines, staff assignments, and escalated issues."
      />

      <div className="flex gap-2 border-b border-sand/50">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.key
                ? "border-b-2 border-ink text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "lines" && (
        <div className="space-y-6">
          <div className="glass-card rounded-3xl p-6">
            <h3 className="mb-4 text-lg font-light">Production Lines</h3>
            {lines.length > 0 ? (
              <DataTable columns={linesColumns} rows={lines} rowKey={(row) => row.id} />
            ) : (
              <EmptyState
                title="No lines configured"
                description="Production lines will appear here once configured."
              />
            )}
          </div>

          <div className="glass-card rounded-3xl p-6">
            <h3 className="mb-4 text-lg font-light">People</h3>
            {people.length > 0 ? (
              <DataTable
                columns={peopleColumns}
                rows={people}
                rowKey={(row) => row.user.id}
              />
            ) : (
              <EmptyState
                title="No people assigned"
                description="Workers and staff will appear here once assigned to this department."
              />
            )}
          </div>
        </div>
      )}

      {tab === "shifts" && (
        <div className="glass-card rounded-3xl p-6">
          <h3 className="mb-4 text-lg font-light">Shift Management</h3>
          <p className="text-sm text-muted">
            Use the People tab to reassign workers to different lines or shifts within this department.
          </p>
          <div className="mt-4">
            <DataTable columns={peopleColumns} rows={people} rowKey={(row) => row.user.id} />
          </div>
        </div>
      )}

      {tab === "escalations" && (
        <div className="glass-card rounded-3xl p-6">
          <h3 className="mb-4 text-lg font-light">Escalated Issues</h3>
          {issues.length > 0 ? (
            <DataTable columns={issuesColumns} rows={issues} rowKey={(row) => row.id} />
          ) : (
            <EmptyState
              title="No escalated issues"
              description="Line issues escalated to you will appear here."
            />
          )}
        </div>
      )}

      {/* Resolve Issue Modal */}
      <Modal
        open={Boolean(selectedIssue)}
        onClose={() => setSelectedIssue(null)}
        title="Resolve Issue"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {selectedIssue?.title ?? selectedIssue?.issue_type} — {selectedIssue?.line_name}
          </p>
          <FormField label="Resolution Note" required htmlFor="resolution-note">
            <textarea
              id="resolution-note"
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              className="w-full rounded-lg border border-sand/50 bg-cream px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ink/20"
              rows={4}
              placeholder="Describe how this issue was resolved..."
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSelectedIssue(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleResolveIssue}
              disabled={!resolutionNote.trim() || resolveMutation.isPending}
            >
              {resolveMutation.isPending ? "Resolving..." : "Resolve"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reassign User Modal */}
      <Modal
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title="Reassign Worker"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Reassign {selectedUser?.user.full_name} to a different line or shift.
          </p>
          <FormField label="Production Line" htmlFor="line-id">
            <Select
              id="line-id"
              value={newLineId}
              onChange={(e) => setNewLineId(e.target.value)}
              options={[
                { value: "", label: "No change" },
                ...lines.map((line) => ({ value: line.id, label: line.name })),
              ]}
            />
          </FormField>
          <FormField label="Shift" htmlFor="shift">
            <Select
              id="shift"
              value={newShift}
              onChange={(e) => setNewShift(e.target.value)}
              options={[
                { value: "", label: "No change" },
                { value: "morning", label: "Morning" },
                { value: "evening", label: "Evening" },
                { value: "night", label: "Night" },
              ]}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSelectedUser(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpdateAssignment}
              disabled={
                (!newLineId && !newShift) || updateAssignmentMutation.isPending
              }
            >
              {updateAssignmentMutation.isPending ? "Updating..." : "Update"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
