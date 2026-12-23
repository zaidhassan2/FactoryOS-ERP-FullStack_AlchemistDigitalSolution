"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { FormField, Input } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn, type TableSort } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { useAdminAuditLogs, useAdminUsers } from "@/hooks/useAdmin";
import { adminService, type AuditLogQuery } from "@/services/admin";
import { ROLE_KEYS, ROLE_LABELS } from "@/lib/rbac";
import {
  AUDIT_ACTION_OPTIONS,
  AUDIT_ACTION_VALUES,
  AUDIT_TABLE_OPTIONS,
  AUDIT_TABLE_VALUES,
} from "@/lib/audit";
import { formatNumber, formatPlantDateTime } from "@/lib/format";
import { todayDateOnly } from "@/lib/dates";
import { getErrorMessage } from "@/lib/api-error";
import { downloadCsv, toCsv } from "@/lib/csv";
import { AuditDetailDrawer } from "./AuditDetailDrawer";
import type { AuditLog, RoleKey } from "@/types/domain";

const PAGE_SIZE = 20;
const EXPORT_LIMIT = 5000;
const EXPORT_PAGE_SIZE = 100;
const SORT_FIELDS = ["created_at", "actor_name", "action", "table_name"] as const;

export function AdminAuditPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedEntry, setSelectedEntry] = useState<AuditLog | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const dateFrom = searchParams.get("date_from") ?? "";
  const dateTo = searchParams.get("date_to") ?? "";
  const actorId = searchParams.get("actor_id") ?? "";
  const roleParam = searchParams.get("actor_role") ?? "";
  const actorRole = (ROLE_KEYS as readonly string[]).includes(roleParam)
    ? (roleParam as RoleKey)
    : undefined;
  const actionParam = searchParams.get("action") ?? "";
  const action = AUDIT_ACTION_VALUES.includes(actionParam) ? actionParam : undefined;
  const tableParam = searchParams.get("table_name") ?? "";
  const tableName = AUDIT_TABLE_VALUES.includes(tableParam) ? tableParam : undefined;
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const sortParam = searchParams.get("sort") ?? "";
  const sortKey = (SORT_FIELDS as readonly string[]).includes(sortParam) ? sortParam : "created_at";
  const sortOrder: "asc" | "desc" = sortParam
    ? searchParams.get("order") === "asc"
      ? "asc"
      : "desc"
    : "desc";
  const sort: TableSort = { key: sortKey, order: sortOrder };

  const usersQuery = useAdminUsers({ page: 1, page_size: 100 });
  const users = usersQuery.data?.items ?? [];

  function setParams(patch: Record<string, string | undefined>, resetPage = true) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    if (resetPage && !("page" in patch)) params.delete("page");
    const qs = params.toString();
    router.replace(`/admin/audit${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  const filters = useMemo(
    () => ({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      actor_id: actorId || undefined,
      actor_role: actorRole,
      action,
      table_name: tableName,
    }),
    [dateFrom, dateTo, actorId, actorRole, action, tableName],
  );

  const queryParams: AuditLogQuery = useMemo(
    () => ({
      ...filters,
      page,
      page_size: PAGE_SIZE,
      sort: sortKey,
      order: sortOrder,
    }),
    [filters, page, sortKey, sortOrder],
  );
  const auditQuery = useAdminAuditLogs(queryParams);
  const rows = auditQuery.data?.items ?? [];
  const activeFilterCount = [dateFrom, dateTo, actorId, actorRole, action, tableName].filter(
    Boolean,
  ).length;
  const total = auditQuery.data?.total ?? 0;
  const isCapped = total > EXPORT_LIMIT;

  function clearFilters() {
    setExportNotice(null);
    router.replace("/admin/audit", { scroll: false });
  }

  function handleSortChange(key: string) {
    if (!(SORT_FIELDS as readonly string[]).includes(key)) return;
    if (sortKey === key) {
      setParams({ sort: key, order: sortOrder === "asc" ? "desc" : "asc" });
    } else {
      setParams({ sort: key, order: "asc" });
    }
  }

  async function handleExport() {
    if (total === 0) return;
    setExporting(true);
    setExportNotice(null);
    try {
      const collected: AuditLog[] = [];
      let exportPage = 1;
      let fetchedTotal = 0;
      let totalPages = 1;
      while (collected.length < EXPORT_LIMIT) {
        const response = await adminService.auditLogs({
          ...filters,
          page: exportPage,
          page_size: EXPORT_PAGE_SIZE,
          sort: sortKey,
          order: sortOrder,
        });
        fetchedTotal = response.total;
        totalPages = response.total_pages;
        collected.push(...response.items);
        if (response.items.length === 0 || exportPage >= totalPages) break;
        exportPage += 1;
      }
      const limited = collected.slice(0, EXPORT_LIMIT);
      const csv = toCsv(
        ["Time (Asia/Karachi)", "Actor", "Actor role", "Action", "Table", "Target ID", "Summary"],
        limited.map((entry) => [
          formatPlantDateTime(entry.created_at),
          entry.actor_name,
          ROLE_LABELS[entry.actor_role],
          entry.action,
          entry.table_name,
          entry.target_id,
          entry.summary ?? "",
        ]),
      );
      downloadCsv(`factoryos-audit-${todayDateOnly()}.csv`, csv);
      if (fetchedTotal > limited.length) {
        const message = `Exported the first ${formatNumber(limited.length)} of ${formatNumber(fetchedTotal)} matching entries (cap: ${formatNumber(EXPORT_LIMIT)} rows).`;
        setExportNotice(message);
        toast.success(message);
      } else {
        const message = `Exported ${formatNumber(limited.length)} audit ${limited.length === 1 ? "entry" : "entries"}.`;
        setExportNotice(message);
        toast.success(message);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  const columns: DataTableColumn<AuditLog>[] = [
    {
      key: "created_at",
      header: "Time (Asia/Karachi)",
      sortable: true,
      render: (row) => (
        <span className="whitespace-nowrap text-xs tabular-nums">
          {formatPlantDateTime(row.created_at)}
        </span>
      ),
    },
    {
      key: "actor_name",
      header: "Actor",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-normal text-[#1A1A1A]">{row.actor_name}</p>
          <p className="text-xs text-[#666157]">{ROLE_LABELS[row.actor_role]}</p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      sortable: true,
      render: (row) => <span className="font-mono text-xs">{row.action}</span>,
    },
    {
      key: "table_name",
      header: "Table",
      sortable: true,
      hideOnMobile: true,
      render: (row) => <span className="font-mono text-xs">{row.table_name}</span>,
    },
    {
      key: "target_id",
      header: "Target ID",
      hideOnMobile: true,
      render: (row) => (
        <span className="block max-w-[10rem] truncate font-mono text-xs" title={row.target_id}>
          {row.target_id}
        </span>
      ),
    },
    {
      key: "summary",
      header: "Summary",
      render: (row) => (
        <span className="line-clamp-2 max-w-[24rem] text-xs leading-relaxed">
          {row.summary ?? `${row.action} on ${row.table_name}`}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="Read-only, append-only record of workspace changes and operational actions. All times are shown in Asia/Karachi (PKT)."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleExport()}
            loading={exporting}
            loadingLabel="Exporting…"
            disabled={total === 0 || auditQuery.isLoading || Boolean(auditQuery.error)}
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      <FilterBar title="Audit filters" activeFilterCount={activeFilterCount} onReset={clearFilters}>
        <FormField label="From date" htmlFor="audit-date-from">
          <Input
            id="audit-date-from"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => setParams({ date_from: event.target.value || undefined })}
            className="sm:w-40"
          />
        </FormField>
        <FormField label="To date" htmlFor="audit-date-to">
          <Input
            id="audit-date-to"
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => setParams({ date_to: event.target.value || undefined })}
            className="sm:w-40"
          />
        </FormField>
        <div className="w-full sm:w-52">
          <Select
            label="Actor"
            hideLabel
            id="audit-actor-filter"
            value={actorId}
            onChange={(event) => setParams({ actor_id: event.target.value || undefined })}
            disabled={usersQuery.isLoading}
            options={[
              { value: "", label: usersQuery.isLoading ? "Loading actors…" : "All actors" },
              ...users.map((user) => ({
                value: user.id,
                label: `${user.full_name} (${ROLE_LABELS[user.role]})`,
              })),
            ]}
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            label="Actor role"
            hideLabel
            id="audit-role-filter"
            value={actorRole ?? ""}
            onChange={(event) => setParams({ actor_role: event.target.value || undefined })}
            options={[
              { value: "", label: "All roles" },
              ...ROLE_KEYS.map((role) => ({ value: role, label: ROLE_LABELS[role] })),
            ]}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            label="Action"
            hideLabel
            id="audit-action-filter"
            value={action ?? ""}
            onChange={(event) => setParams({ action: event.target.value || undefined })}
            options={[{ value: "", label: "All actions" }, ...AUDIT_ACTION_OPTIONS]}
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            label="Table"
            hideLabel
            id="audit-table-filter"
            value={tableName ?? ""}
            onChange={(event) => setParams({ table_name: event.target.value || undefined })}
            options={[
              { value: "", label: "All tables" },
              ...AUDIT_TABLE_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
              })),
            ]}
          />
        </div>
      </FilterBar>

      <div className="space-y-1.5 text-xs font-light text-[#666157]">
        <p>
          Audit records are append-only and cannot be edited or deleted. CSV export uses the current
          filters and sort order, newest first by default, and is capped at{" "}
          {formatNumber(EXPORT_LIMIT)} rows. Formula-like cell values are escaped in the shared CSV
          helper.
        </p>
        {isCapped && (
          <p role="status" className="text-[#8A5A00]">
            The current filtered view has {formatNumber(total)} matching entries; export is limited
            to the first {formatNumber(EXPORT_LIMIT)} rows.
          </p>
        )}
        {exportNotice && (
          <p role="status" className="text-[#1A1A1A]">
            {exportNotice}
          </p>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={auditQuery.isLoading}
        error={auditQuery.error}
        onRetry={() => void auditQuery.refetch()}
        sort={sort}
        onSortChange={handleSortChange}
        onRowClick={(row) => setSelectedEntry(row)}
        caption="Audit log entries. Select a row to view details."
        emptyTitle={
          activeFilterCount > 0 ? "No audit entries match these filters" : "No audit entries yet"
        }
        emptyDescription={
          activeFilterCount > 0
            ? "Try widening the date range or clearing filters."
            : "Actions across the workspace will appear here as they happen."
        }
        emptyAction={
          activeFilterCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
      />

      {auditQuery.data && auditQuery.data.total > 0 && (
        <Pagination
          page={auditQuery.data.page}
          totalPages={auditQuery.data.total_pages}
          total={auditQuery.data.total}
          pageSize={PAGE_SIZE}
          onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
        />
      )}

      <AuditDetailDrawer entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
