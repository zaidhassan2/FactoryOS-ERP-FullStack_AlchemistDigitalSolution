"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn, type TableSort } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { UserAvatar } from "@/components/UserAvatar";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useDepartments } from "@/hooks/useOrganization";
import {
  useAdminUsers,
  useDeactivateUser,
  useReactivateUser,
  useResetUserPassword,
} from "@/hooks/useAdmin";
import { ROLE_KEYS, ROLE_LABELS } from "@/lib/rbac";
import { formatPlantDateTime } from "@/lib/format";
import { formatShift } from "@/lib/utils";
import { UserFormModal } from "./UserFormModal";
import { UserDetailDrawer } from "./UserDetailDrawer";
import { ReasonConfirmDialog } from "@/components/admin/ReasonConfirmDialog";
import {
  TemporaryPasswordDialog,
  type TemporaryPasswordPayload,
} from "@/components/admin/TemporaryPasswordDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { RoleKey, UserWithRelations } from "@/types/domain";

const PAGE_SIZE = 10;
const SORT_FIELDS = ["full_name", "email", "role", "last_login_at"] as const;

export function AdminUsersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const departments = useDepartments(true);

  const q = searchParams.get("q") ?? "";
  const roleParam = searchParams.get("role") ?? "";
  const role = (ROLE_KEYS as readonly string[]).includes(roleParam)
    ? (roleParam as RoleKey)
    : undefined;
  const departmentId = searchParams.get("department_id") ?? "";
  const statusParam = searchParams.get("status") ?? "";
  const status: "active" | "inactive" | undefined =
    statusParam === "active" || statusParam === "inactive" ? statusParam : undefined;
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const sortParam = searchParams.get("sort") ?? "";
  const sortKey = (SORT_FIELDS as readonly string[]).includes(sortParam) ? sortParam : "";
  const sortOrder: "asc" | "desc" = searchParams.get("order") === "desc" ? "desc" : "asc";
  const sort: TableSort | null = sortKey ? { key: sortKey, order: sortOrder } : null;

  const [searchInput, setSearchInput] = useState(q);
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserWithRelations | null>(null);
  const [detailUser, setDetailUser] = useState<UserWithRelations | null>(null);
  const [tempPayload, setTempPayload] = useState<TemporaryPasswordPayload | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserWithRelations | null>(null);
  const [reactivateTarget, setReactivateTarget] = useState<UserWithRelations | null>(null);
  const [resetTarget, setResetTarget] = useState<UserWithRelations | null>(null);

  const deactivate = useDeactivateUser();
  const reactivate = useReactivateUser();
  const resetPassword = useResetUserPassword();

  function setParams(patch: Record<string, string | undefined>, resetPage = true) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    if (resetPage && !("page" in patch)) params.delete("page");
    const qs = params.toString();
    router.replace(`/admin/users${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  useEffect(() => {
    if (searchParams.get("create") === "1") {
      setCreateOpen(true);
      setParams({ create: undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const normalized = debouncedSearch.trim();
    if (normalized !== q) {
      setParams({ q: normalized || undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, q]);

  const query = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      search: q || undefined,
      role,
      department_id: departmentId || undefined,
      status,
      sort: sortKey || undefined,
      order: sortKey ? sortOrder : undefined,
    }),
    [page, q, role, departmentId, status, sortKey, sortOrder],
  );

  const usersQuery = useAdminUsers(query);
  const rows = usersQuery.data?.items ?? [];

  const activeFilterCount = [q, role, departmentId, status].filter(Boolean).length;

  function clearFilters() {
    setSearchInput("");
    router.replace("/admin/users", { scroll: false });
  }

  function handleSortChange(key: string) {
    if (!(SORT_FIELDS as readonly string[]).includes(key)) return;
    if (sort?.key === key) {
      setParams({
        sort: key,
        order: sort.order === "asc" ? "desc" : "asc",
      });
    } else {
      setParams({ sort: key, order: "asc" });
    }
  }

  function handleDeactivateConfirm(reason: string) {
    if (!deactivateTarget) return;
    deactivate.mutate(
      { id: deactivateTarget.id, reason },
      {
        onSuccess: () => {
          setDeactivateTarget(null);
          deactivate.reset();
        },
      },
    );
  }

  function handleReactivateConfirm(reason: string) {
    if (!reactivateTarget) return;
    reactivate.mutate(
      { id: reactivateTarget.id, reason },
      {
        onSuccess: () => {
          setReactivateTarget(null);
          reactivate.reset();
        },
      },
    );
  }

  function handleResetConfirm() {
    if (!resetTarget) return;
    resetPassword.mutate(resetTarget.id, {
      onSuccess: (data) => {
        setTempPayload({
          fullName: data.user.full_name,
          email: data.user.email,
          password: data.temporary_password,
          reason: "reset",
        });
        setResetTarget(null);
        resetPassword.reset();
      },
    });
  }

  const columns: DataTableColumn<UserWithRelations>[] = [
    {
      key: "full_name",
      header: "User",
      sortable: true,
      render: (row) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar name={row.full_name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-normal text-[#1A1A1A]">{row.full_name}</p>
            <p className="truncate text-xs text-[#666157]">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      sortable: true,
      render: (row) => <span className="text-xs">{row.email}</span>,
    },
    {
      key: "role",
      header: "Role",
      sortable: true,
      render: (row) => <span>{ROLE_LABELS[row.role]}</span>,
    },
    {
      key: "department",
      header: "Department",
      render: (row) => <span>{row.department_name ?? "—"}</span>,
    },
    {
      key: "line",
      header: "Line",
      render: (row) => <span>{row.line_name ?? "—"}</span>,
    },
    {
      key: "shift",
      header: "Shift",
      render: (row) => (
        <span className="whitespace-nowrap">{row.shift ? formatShift(row.shift) : "—"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.is_active ? "active" : "inactive"} />,
    },
    {
      key: "last_login_at",
      header: "Last login",
      sortable: true,
      render: (row) => (
        <span className="whitespace-nowrap text-xs">
          {row.last_login_at ? formatPlantDateTime(row.last_login_at) : "—"}
        </span>
      ),
    },
    {
      key: "must_change_password",
      header: "Must change",
      render: (row) =>
        row.must_change_password ? (
          <StatusBadge status="submitted" label="Must change" />
        ) : (
          <span className="text-[#666157]">—</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => setDetailUser(row)}>
            View
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setEditUser(row)}>
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Create and manage accounts, role assignments, access status, and temporary passwords."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void usersQuery.refetch()}
              loading={usersQuery.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Add user
            </Button>
          </>
        }
      />

      <FilterBar title="User filters" activeFilterCount={activeFilterCount} onReset={clearFilters}>
        <FormField label="Search" htmlFor="users-search" className="min-w-[13rem] flex-1">
          <Input
            id="users-search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Name or email"
            aria-describedby={formFieldDescribedBy("users-search")}
            className="sm:w-64"
          />
        </FormField>
        <div className="w-full sm:w-44">
          <Select
            label="Role"
            hideLabel
            id="users-role-filter"
            value={role ?? ""}
            onChange={(event) => setParams({ role: event.target.value || undefined })}
            options={[
              { value: "", label: "All roles" },
              ...ROLE_KEYS.map((item) => ({ value: item, label: ROLE_LABELS[item] })),
            ]}
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            label="Department"
            hideLabel
            id="users-department-filter"
            value={departmentId}
            onChange={(event) => setParams({ department_id: event.target.value || undefined })}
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
        <div className="w-full sm:w-40">
          <Select
            label="Status"
            hideLabel
            id="users-status-filter"
            value={status ?? ""}
            onChange={(event) => setParams({ status: event.target.value || undefined })}
            options={[
              { value: "", label: "All statuses" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={usersQuery.isLoading}
        error={usersQuery.error}
        onRetry={() => void usersQuery.refetch()}
        sort={sort}
        onSortChange={handleSortChange}
        caption="FactoryOS users"
        emptyTitle={activeFilterCount > 0 ? "No users match these filters" : "No users yet"}
        emptyDescription={
          activeFilterCount > 0
            ? "Try a different search or clear the filters."
            : "Create the first user account to get started."
        }
        emptyAction={
          activeFilterCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              Add user
            </Button>
          )
        }
      />

      {usersQuery.data && usersQuery.data.total > 0 && (
        <Pagination
          page={usersQuery.data.page}
          totalPages={usersQuery.data.total_pages}
          total={usersQuery.data.total}
          pageSize={PAGE_SIZE}
          onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
        />
      )}

      <UserFormModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onTemporaryPassword={setTempPayload}
      />

      {editUser && (
        <UserFormModal
          open={Boolean(editUser)}
          mode="edit"
          user={editUser}
          onClose={() => setEditUser(null)}
          onTemporaryPassword={setTempPayload}
        />
      )}

      <UserDetailDrawer
        user={detailUser}
        onClose={() => setDetailUser(null)}
        onEdit={(user) => {
          setDetailUser(null);
          setEditUser(user);
        }}
        onResetPassword={(user) => setResetTarget(user)}
        onDeactivate={(user) => setDeactivateTarget(user)}
        onReactivate={(user) => setReactivateTarget(user)}
      />

      <TemporaryPasswordDialog payload={tempPayload} onClose={() => setTempPayload(null)} />

      <ReasonConfirmDialog
        open={Boolean(deactivateTarget)}
        title={`Deactivate ${deactivateTarget?.full_name ?? "user"}?`}
        description="The account will lose access immediately. This is blocked while the user has an open assignment, an open clock-in, or supervises an active line."
        confirmLabel="Deactivate user"
        destructive
        pending={deactivate.isPending}
        onClose={() => {
          if (!deactivate.isPending) setDeactivateTarget(null);
        }}
        onConfirm={handleDeactivateConfirm}
      />

      <ReasonConfirmDialog
        open={Boolean(reactivateTarget)}
        title={`Reactivate ${reactivateTarget?.full_name ?? "user"}?`}
        description="The account will be able to sign in again with its existing credentials and any required password change."
        confirmLabel="Reactivate user"
        pending={reactivate.isPending}
        onClose={() => {
          if (!reactivate.isPending) setReactivateTarget(null);
        }}
        onConfirm={handleReactivateConfirm}
      />

      <ConfirmDialog
        open={Boolean(resetTarget)}
        onClose={() => {
          if (!resetPassword.isPending) setResetTarget(null);
        }}
        onConfirm={handleResetConfirm}
        title={`Reset password for ${resetTarget?.full_name ?? "user"}?`}
        description="A new one-time temporary password will replace the current password. It will be shown once and the user must change it at next sign-in."
        confirmLabel="Reset password"
        pending={resetPassword.isPending}
      />
    </div>
  );
}
