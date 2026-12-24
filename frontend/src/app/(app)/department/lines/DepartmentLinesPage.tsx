"use client";

import { useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useSession } from "@/hooks/useAuth";
import {
  useDepartments,
  useDepartmentLines,
  useDepartmentPeople,
  useDepartmentLineIssues,
  useResolveLineIssue,
  useUpdateUserAssignment,
  useWorkerOpenAssignments,
} from "@/hooks/useDepartment";
import { todayDateOnly } from "@/lib/dates";
import { ROLE_LABELS } from "@/lib/rbac";
import { formatDateTime } from "@/lib/utils";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import {
  resolveLineIssueFormSchema,
  updateUserAssignmentFormSchema,
  type ResolveLineIssueFormValues,
  type UpdateUserAssignmentFormValues,
} from "@/lib/validation";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input, Textarea, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { Pagination } from "@/components/ui/Pagination";
import type { DepartmentPeopleResponse, DepartmentLineIssueListQuery } from "@/services/department";
import type { LineIssueWithRelations, ProductionLineWithRelations, Shift } from "@/types/domain";

const TABS: readonly TabItem[] = [
  { key: "lines", label: "Lines & People" },
  { key: "escalations", label: "Escalations" },
];

type TabKey = (typeof TABS)[number]["key"];
type PersonRow = DepartmentPeopleResponse["items"][number];

const PEOPLE_PAGE_SIZE = 10;
const ISSUES_PAGE_SIZE = 20;

const SHIFT_OPTIONS = [
  { value: "", label: "No change" },
  { value: "morning", label: "Morning" },
  { value: "evening", label: "Evening" },
  { value: "night", label: "Night" },
];

function attendanceBadge(status: PersonRow["attendance_status"]) {
  if (status === "present") return <StatusBadge status="approved" label="Present" />;
  if (status === "clocked_in") return <StatusBadge status="submitted" label="Clocked in" />;
  if (status === "leave") return <StatusBadge status="pending" label="Leave" />;
  return <StatusBadge status="pending" label="Absent" />;
}

function ResolveIssueModal({
  issue,
  onClose,
}: {
  issue: LineIssueWithRelations | null;
  onClose: () => void;
}) {
  const resolve = useResolveLineIssue();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ResolveLineIssueFormValues>({
    resolver: zodResolver(resolveLineIssueFormSchema),
    defaultValues: { resolution_note: "" },
  });

  function onSubmit(values: ResolveLineIssueFormValues) {
    if (!issue) return;
    resolve.mutate(
      { id: issue.id, resolution_note: values.resolution_note },
      {
        onSuccess: () => {
          onClose();
          reset();
        },
        onError: (error) => {
          if (!applyServerFieldErrors(error, setError as (field: string, message: string) => void))
            toast.error(getErrorMessage(error));
        },
      },
    );
  }

  return (
    <Modal
      open={Boolean(issue)}
      onClose={() => !resolve.isPending && onClose()}
      title="Resolve Issue"
      dismissible={!resolve.isPending}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <p className="text-sm text-muted">
          {issue?.title ?? issue?.issue_type} — {issue?.line_name}
        </p>
        <FormField
          label="Resolution Note"
          htmlFor="resolution-note"
          required
          error={errors.resolution_note?.message}
        >
          <Textarea
            id="resolution-note"
            rows={4}
            {...register("resolution_note")}
            invalid={Boolean(errors.resolution_note)}
            aria-describedby={formFieldDescribedBy(
              "resolution-note",
              errors.resolution_note?.message,
            )}
            placeholder="Describe how this issue was resolved..."
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={resolve.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={resolve.isPending}>
            Resolve
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ReassignModal({
  person,
  lines,
  onClose,
  onSaved,
}: {
  person: PersonRow | null;
  lines: ProductionLineWithRelations[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const update = useUpdateUserAssignment();
  const openAssignments = useWorkerOpenAssignments(person?.user.id);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors },
  } = useForm<UpdateUserAssignmentFormValues>({
    resolver: zodResolver(updateUserAssignmentFormSchema),
    defaultValues: { line_id: "", shift: "" },
  });

  const selectedLine = watch("line_id");
  const hasBlockingAssignment = useMemo(() => {
    if (!person) return false;
    const targetLine = selectedLine === "null" ? null : selectedLine || person.user.line_id;
    const items = openAssignments.data?.items ?? [];
    return items.some((assignment) => {
      const orderLine = assignment.line_id;
      if (targetLine === null) return true;
      return orderLine !== targetLine;
    });
  }, [person, selectedLine, openAssignments.data]);

  function onSubmit(values: UpdateUserAssignmentFormValues) {
    if (!person) return;
    const payload: { line_id?: string | null; shift?: string | null } = {};
    if (values.line_id === "null") payload.line_id = null;
    else if (values.line_id !== "") payload.line_id = values.line_id;
    if (values.shift === "null") payload.shift = null;
    else if (values.shift !== "") payload.shift = values.shift as Shift;
    if (Object.keys(payload).length === 0) return;
    update.mutate(
      { userId: person.user.id, ...payload },
      {
        onSuccess: () => {
          toast.success("Assignment updated");
          onSaved();
          onClose();
          reset();
        },
        onError: (error) => {
          if (!applyServerFieldErrors(error, setError as (field: string, message: string) => void))
            toast.error(getErrorMessage(error));
        },
      },
    );
  }

  return (
    <Modal
      open={Boolean(person)}
      onClose={() => !update.isPending && onClose()}
      title="Reassign Worker"
      dismissible={!update.isPending}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <p className="text-sm text-muted">
          Reassign {person?.user.full_name} to a different line or shift.
        </p>
        {hasBlockingAssignment && (
          <p
            role="alert"
            className="rounded-xl border border-[#D9A21F]/50 bg-[#F5B82E]/15 px-3 py-2 text-xs text-[#1A1A1A]"
          >
            This worker has an open assignment on another line. The update will be rejected until it
            is completed or cancelled.
          </p>
        )}
        <FormField label="Production Line" htmlFor="reassign-line" error={errors.line_id?.message}>
          <Select
            id="reassign-line"
            {...register("line_id")}
            invalid={Boolean(errors.line_id)}
            options={[
              { value: "", label: "No change" },
              ...lines.map((line) => ({ value: line.id, label: line.name })),
              { value: "null", label: "Unassigned" },
            ]}
          />
        </FormField>
        <FormField label="Shift" htmlFor="reassign-shift" error={errors.shift?.message}>
          <Select
            id="reassign-shift"
            {...register("shift")}
            invalid={Boolean(errors.shift)}
            options={[...SHIFT_OPTIONS, { value: "null", label: "Unassigned" }]}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={update.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={update.isPending}>
            Update
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function DepartmentLinesPage() {
  const session = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = session.data;
  const departmentsQuery = useDepartments();
  const deptParam = searchParams.get("dept") ?? "";
  const departmentId =
    user?.department_id ??
    departmentsQuery.data?.items.find((item) => item.id === deptParam)?.id ??
    departmentsQuery.data?.items[0]?.id;
  const date = todayDateOnly();

  const tab = (searchParams.get("tab") as TabKey) || "lines";
  const setTab = (newTab: TabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", newTab);
    router.push(`/department/lines?${params.toString()}`);
  };

  const peopleSearch = searchParams.get("q") ?? "";
  const peopleShift = searchParams.get("shift") ?? "";
  const peoplePage = Math.max(1, Number(searchParams.get("page")) || 1);
  const issueLineId = searchParams.get("line_id") ?? "";
  const issuePage = Math.max(1, Number(searchParams.get("issue_page")) || 1);

  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
    if (key !== "page" && key !== "issue_page") {
      params.delete("page");
      params.delete("issue_page");
    }
    const qs = params.toString();
    router.replace(`/department/lines${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const linesQuery = useDepartmentLines(departmentId);
  const peopleQuery = useDepartmentPeople(departmentId, {
    date,
    shift: peopleShift || undefined,
  });
  const issuesQuery = useDepartmentLineIssues({
    status: "open",
    escalated: true,
    line_id: issueLineId || undefined,
    page: issuePage,
    page_size: ISSUES_PAGE_SIZE,
  } as DepartmentLineIssueListQuery);

  const [selectedIssue, setSelectedIssue] = useState<LineIssueWithRelations | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<PersonRow | null>(null);

  const lines = linesQuery.data?.items ?? [];
  const issues = issuesQuery.data?.items ?? [];

  const filteredPeople = useMemo(() => {
    const items = peopleQuery.data?.items ?? [];
    const term = peopleSearch.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (row) =>
        row.user.full_name.toLowerCase().includes(term) ||
        row.user.email.toLowerCase().includes(term) ||
        ROLE_LABELS[row.user.role].toLowerCase().includes(term),
    );
  }, [peopleQuery.data, peopleSearch]);

  const peopleTotalPages = Math.max(1, Math.ceil(filteredPeople.length / PEOPLE_PAGE_SIZE));
  const safePeoplePage = Math.min(peoplePage, peopleTotalPages);
  const pagedPeople = filteredPeople.slice(
    (safePeoplePage - 1) * PEOPLE_PAGE_SIZE,
    safePeoplePage * PEOPLE_PAGE_SIZE,
  );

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

  const peopleColumns: DataTableColumn<PersonRow>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div>
          <p className="font-light">{row.user.full_name}</p>
          <p className="text-xs text-muted">{row.user.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => <span className="text-sm">{ROLE_LABELS[row.user.role]}</span>,
    },
    {
      key: "line",
      header: "Line",
      render: (row) => <span className="text-sm">{row.line?.name ?? "—"}</span>,
    },
    {
      key: "shift",
      header: "Shift",
      render: (row) => <span className="text-sm capitalize">{row.user.shift ?? "—"}</span>,
    },
    {
      key: "attendance",
      header: "Attendance",
      render: (row) => attendanceBadge(row.attendance_status),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) =>
        row.user.role === "worker" ? (
          <Button variant="secondary" size="sm" onClick={() => setSelectedPerson(row)}>
            Reassign
          </Button>
        ) : null,
    },
  ];

  const issuesColumns: DataTableColumn<LineIssueWithRelations>[] = [
    {
      key: "title",
      header: "Issue",
      render: (row) => (
        <div>
          <p className="font-light">{row.title ?? row.issue_type.replace(/_/g, " ")}</p>
          <p className="text-xs text-muted">
            {row.line_name} · {row.reporter_name}
          </p>
        </div>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      render: (row) => <StatusBadge status={row.severity} />,
    },
    {
      key: "escalated",
      header: "Escalation",
      render: (row) =>
        row.escalated ? (
          <StatusBadge status="submitted" label="Escalated" />
        ) : (
          <span className="text-xs text-muted">—</span>
        ),
    },
    {
      key: "reported",
      header: "Reported",
      render: (row) => <span className="text-xs">{formatDateTime(row.created_at)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <Button variant="secondary" size="sm" onClick={() => setSelectedIssue(row)}>
          Resolve
        </Button>
      ),
    },
  ];

  if (
    session.isLoading ||
    linesQuery.isLoading ||
    peopleQuery.isLoading ||
    issuesQuery.isLoading ||
    (!user?.department_id && departmentsQuery.isLoading)
  ) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Lines & People"
          description="Manage production lines, staff, and issues."
        />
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

  if (
    linesQuery.error ||
    peopleQuery.error ||
    issuesQuery.error ||
    (!user?.department_id && departmentsQuery.error)
  ) {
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
        actions={
          !user?.department_id ? (
            <div className="w-56">
              <Select
                label="Department"
                hideLabel
                value={departmentId ?? ""}
                onChange={(event) => setParam("dept", event.target.value)}
                options={(departmentsQuery.data?.items ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
            </div>
          ) : undefined
        }
      />

      <Tabs tabs={TABS} activeKey={tab} onChange={setTab} ariaLabel="Department sections" />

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
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-light">People</h3>
              <div className="flex flex-wrap items-end gap-3">
                <FormField label="Shift" htmlFor="people-shift">
                  <Select
                    id="people-shift"
                    value={peopleShift}
                    onChange={(event) => setParam("shift", event.target.value)}
                    options={[
                      { value: "", label: "All shifts" },
                      { value: "morning", label: "Morning" },
                      { value: "evening", label: "Evening" },
                      { value: "night", label: "Night" },
                    ]}
                  />
                </FormField>
                <FormField label="Search" htmlFor="people-search">
                  <Input
                    id="people-search"
                    value={peopleSearch}
                    onChange={(event) => setParam("q", event.target.value)}
                    placeholder="Name, email, or role"
                    className="w-56"
                  />
                </FormField>
              </div>
            </div>
            {filteredPeople.length > 0 ? (
              <>
                <DataTable
                  columns={peopleColumns}
                  rows={pagedPeople}
                  rowKey={(row) => row.user.id}
                  caption="Department people"
                />
                <Pagination
                  page={safePeoplePage}
                  totalPages={peopleTotalPages}
                  total={filteredPeople.length}
                  pageSize={PEOPLE_PAGE_SIZE}
                  onPageChange={(page) => setParam("page", String(page))}
                />
              </>
            ) : (
              <EmptyState
                title={peopleSearch || peopleShift ? "No matching people" : "No people assigned"}
                description={
                  peopleSearch || peopleShift
                    ? "Try adjusting the search or shift filter."
                    : "Workers and staff will appear here once assigned to this department."
                }
              />
            )}
          </div>
        </div>
      )}

      {tab === "escalations" && (
        <div className="glass-card rounded-3xl p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-light">Escalated Issues</h3>
            <FormField label="Line" htmlFor="issue-line">
              <Select
                id="issue-line"
                value={issueLineId}
                onChange={(event) => setParam("line_id", event.target.value)}
                options={[
                  { value: "", label: "All lines" },
                  ...lines.map((line) => ({ value: line.id, label: line.name })),
                ]}
              />
            </FormField>
          </div>
          {issues.length > 0 ? (
            <>
              <DataTable
                columns={issuesColumns}
                rows={issues}
                rowKey={(row) => row.id}
                caption="Escalated line issues"
              />
              <Pagination
                page={issuePage}
                totalPages={issuesQuery.data?.total_pages ?? 0}
                total={issuesQuery.data?.total ?? 0}
                pageSize={ISSUES_PAGE_SIZE}
                onPageChange={(page) => setParam("issue_page", String(page))}
              />
            </>
          ) : (
            <EmptyState
              title="No escalated issues"
              description="Line issues escalated to you will appear here."
            />
          )}
        </div>
      )}

      <ResolveIssueModal issue={selectedIssue} onClose={() => setSelectedIssue(null)} />
      <ReassignModal
        person={selectedPerson}
        lines={lines}
        onClose={() => setSelectedPerson(null)}
        onSaved={() => {
          void peopleQuery.refetch();
        }}
      />
    </div>
  );
}
