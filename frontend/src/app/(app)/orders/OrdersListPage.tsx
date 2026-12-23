"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useUrlParams } from "@/hooks/useUrlParams";
import { useDepartments } from "@/hooks/useOrganization";
import { useOrders } from "@/hooks/useOrders";
import { ORDER_STATUS_LABELS } from "@/lib/status";
import { can } from "@/lib/rbac";
import { formatDateOnly } from "@/lib/utils";
import type { OrderSortField } from "@/services/orders";
import type { OrderStatus, ProductionOrderWithRelations, RoleKey } from "@/types/domain";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Input, FormField, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select, type SelectOption } from "@/components/ui/Select";
import { DateRangeFilter } from "@/components/ui/DateRangeFilter";
import { FilterBar } from "@/components/ui/FilterBar";
import { DataTable, type DataTableColumn, type TableSort } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ImageSlot } from "@/components/ImageSlot";

const PAGE_SIZE = 10;
const SORT_FIELDS: readonly OrderSortField[] = ["created_at", "due_date", "batch_code", "status"];

const KNOWN_ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "in_progress",
  "completed",
  "cancelled",
];

const STATUS_OPTIONS: SelectOption[] = [
  { value: "", label: "All statuses" },
  { value: "pending", label: ORDER_STATUS_LABELS.pending },
  { value: "in_progress", label: ORDER_STATUS_LABELS.in_progress },
  { value: "completed", label: ORDER_STATUS_LABELS.completed },
  { value: "cancelled", label: ORDER_STATUS_LABELS.cancelled },
];

function getListDescription(role: RoleKey | undefined, departmentName?: string | null): string {
  if (role === "dept_head") {
    return `Production orders for ${departmentName ?? "your department"}. Track progress, due dates, and order status.`;
  }
  if (role === "supervisor") {
    return "Production orders assigned to you or your line. Open an order to review its progress.";
  }
  if (role === "plant_manager") {
    return "Read-only view of all production orders across the factory.";
  }
  return "Track production orders across every department, line, and batch.";
}

function progressPercent(completed: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completed / target) * 100)));
}

const ORDER_COLUMNS: DataTableColumn<ProductionOrderWithRelations>[] = [
  {
    key: "batch_code",
    header: "Order / batch",
    sortable: true,
    render: (order) => (
      <div className="min-w-0">
        <Link
          href={`/orders/${order.id}`}
          className="focus-ring rounded-md font-normal text-[#1A1A1A] underline decoration-[#1A1A1A]/20 underline-offset-4 transition-colors hover:decoration-[#FF4B1F]"
        >
          {order.order_number}
        </Link>
        <p className="mt-0.5 text-xs font-light tracking-[0.02em] text-[#666157]">
          {order.batch_code}
        </p>
      </div>
    ),
  },
  {
    key: "product",
    header: "Product",
    render: (order) => (
      <div className="flex min-w-0 items-center gap-3">
        <ImageSlot id="sku-thumbnail" aspect="1/1" className="h-10 w-10 rounded-lg" />
        <div className="min-w-0">
          <p className="font-light text-[#1A1A1A]">{order.sku.name}</p>
          <p className="mt-0.5 text-xs text-[#666157]">{order.sku.code}</p>
        </div>
      </div>
    ),
  },
  {
    key: "line",
    header: "Department / line",
    render: (order) => (
      <div className="min-w-0">
        <p className="font-light text-[#1A1A1A]">{order.department_name}</p>
        <p className="mt-0.5 text-xs text-[#666157]">{order.line_name}</p>
      </div>
    ),
  },
  {
    key: "supervisor",
    header: "Supervisor",
    render: (order) => <span className="font-light text-[#1A1A1A]">{order.supervisor_name}</span>,
  },
  {
    key: "due_date",
    header: "Due date",
    sortable: true,
    render: (order) => (
      <span className="whitespace-nowrap font-light text-[#1A1A1A]">
        {formatDateOnly(order.due_date)}
      </span>
    ),
  },
  {
    key: "quantity",
    header: "Progress",
    render: (order) => {
      const percent = progressPercent(order.completed_quantity, order.target_quantity);
      return (
        <div className="min-w-[7.5rem]">
          <p className="whitespace-nowrap text-sm tabular-nums font-light text-[#1A1A1A]">
            {order.completed_quantity} / {order.target_quantity}
            <span className="ml-1 text-xs text-[#666157]">{order.sku.unit}</span>
          </p>
          <div
            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1A1A1A]/10"
            role="progressbar"
            aria-label={`${order.order_number} completion`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div className="h-full rounded-full bg-[#3F7D58]" style={{ width: `${percent}%` }} />
          </div>
        </div>
      );
    },
  },
  {
    key: "status",
    header: "Status",
    sortable: true,
    render: (order) => (
      <StatusBadge status={order.status} label={ORDER_STATUS_LABELS[order.status]} />
    ),
  },
  {
    key: "actions",
    header: "Action",
    align: "right",
    hideOnMobile: true,
    render: (order) => (
      <Link
        href={`/orders/${order.id}`}
        className={buttonStyles("ghost", "sm", "whitespace-nowrap")}
        aria-label={`View order ${order.order_number}`}
      >
        View
        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </Link>
    ),
  },
];

export function OrdersListPage() {
  const session = useSession();
  const user = session.data;
  const role = user?.role;
  const canCreate = role ? can(role, "orders.create") : false;
  const showDepartmentFilter = role === "admin" || role === "plant_manager";
  const { searchParams, setParams, replaceAll } = useUrlParams();

  const q = searchParams.get("q") ?? "";
  const statusParam = searchParams.get("status") ?? "";
  const status: OrderStatus | "" = (KNOWN_ORDER_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as OrderStatus)
    : "";
  const departmentId = searchParams.get("department_id") ?? "";
  const from = searchParams.get("date_from") ?? "";
  const to = searchParams.get("date_to") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const sortParam = searchParams.get("sort") ?? "";
  const sortKey = (SORT_FIELDS as readonly string[]).includes(sortParam)
    ? (sortParam as OrderSortField)
    : null;
  const sort: TableSort | null = sortKey
    ? { key: sortKey, order: searchParams.get("order") === "desc" ? "desc" : "asc" }
    : null;

  const [searchInput, setSearchInput] = useState(q);
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const departmentsQuery = useDepartments(false, {
    enabled: showDepartmentFilter,
  });

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    const normalized = debouncedSearch.trim();
    if (normalized !== q) setParams({ q: normalized || undefined });
  }, [debouncedSearch, q, setParams]);

  function clearFilters() {
    setSearchInput("");
    replaceAll({});
  }

  function handleSortChange(key: string) {
    if (!(SORT_FIELDS as readonly string[]).includes(key)) return;
    const nextOrder = sort?.key === key ? (sort.order === "asc" ? "desc" : "asc") : "asc";
    setParams({ sort: key, order: nextOrder });
  }

  const invalidDateRange = Boolean(from && to && from > to);
  const activeDateRange = invalidDateRange
    ? { from: undefined, to: undefined }
    : { from: from || undefined, to: to || undefined };

  const query = {
    page,
    page_size: PAGE_SIZE,
    search: q.trim() || undefined,
    status: status || undefined,
    department_id: showDepartmentFilter && departmentId ? departmentId : undefined,
    date_from: activeDateRange.from,
    date_to: activeDateRange.to,
    date_field: activeDateRange.from || activeDateRange.to ? ("due_date" as const) : undefined,
    sort: sort ? (sort.key as OrderSortField) : undefined,
    order: sort?.order,
  };

  const ordersQuery = useOrders(query);
  const orders = ordersQuery.data?.items ?? [];

  const activeFilterCount = [
    q.trim() ? 1 : 0,
    status ? 1 : 0,
    showDepartmentFilter && departmentId ? 1 : 0,
    from || to ? 1 : 0,
  ].reduce((total, active) => total + active, 0);

  const departmentOptions: SelectOption[] = [
    { value: "", label: "All departments" },
    ...(departmentsQuery.data ?? []).map((department) => ({
      value: department.id,
      label: department.name,
    })),
  ];

  const hasActiveFilters = activeFilterCount > 0;
  const emptyAction = hasActiveFilters ? (
    <Button variant="secondary" size="sm" onClick={clearFilters}>
      Clear filters
    </Button>
  ) : canCreate ? (
    <Link href="/orders/new" className={buttonStyles("primary", "sm")}>
      <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      New order
    </Link>
  ) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production orders"
        description={getListDescription(role, user?.department_name)}
        actions={
          canCreate ? (
            <Link href="/orders/new" className={buttonStyles("primary", "sm")}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              New order
            </Link>
          ) : undefined
        }
      />

      <section className="glass-card rounded-2xl p-4">
        <FilterBar
          title="Filter orders"
          activeFilterCount={activeFilterCount}
          onReset={clearFilters}
        >
          <FormField label="Search" htmlFor="orders-search" className="w-full sm:w-64">
            <Input
              id="orders-search"
              type="search"
              placeholder="Order #, batch, SKU…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-describedby={formFieldDescribedBy("orders-search")}
            />
          </FormField>
          <Select
            id="orders-status"
            label="Status"
            options={STATUS_OPTIONS}
            value={status}
            onChange={(event) => setParams({ status: event.target.value || undefined })}
            containerClassName="w-full sm:w-44"
          />
          {showDepartmentFilter && (
            <Select
              id="orders-department"
              label="Department"
              options={departmentOptions}
              value={departmentId}
              onChange={(event) => setParams({ department_id: event.target.value || undefined })}
              containerClassName="w-full sm:w-48"
              disabled={departmentsQuery.isLoading}
              placeholder={undefined}
            />
          )}
          <DateRangeFilter
            label="Due date"
            idPrefix="orders-due"
            from={from}
            to={to}
            onChange={(value) =>
              setParams({
                date_from: value.from || undefined,
                date_to: value.to || undefined,
              })
            }
            className="w-full sm:w-auto"
          />
        </FilterBar>
      </section>

      <div className="space-y-4">
        <DataTable<ProductionOrderWithRelations>
          columns={ORDER_COLUMNS}
          rows={orders}
          rowKey={(order) => order.id}
          loading={ordersQuery.isLoading}
          error={ordersQuery.error}
          onRetry={() => void ordersQuery.refetch()}
          sort={sort}
          onSortChange={handleSortChange}
          caption="Production orders"
          emptyTitle={
            hasActiveFilters ? "No orders match your filters" : "No production orders yet"
          }
          emptyDescription={
            hasActiveFilters
              ? "Try adjusting your search, status, department, or due date filters."
              : canCreate
                ? "Create a production order to start planning a batch."
                : "Production orders will appear here once they are created."
          }
          emptyAction={emptyAction}
        />
        {ordersQuery.data && ordersQuery.data.total > 0 && (
          <Pagination
            page={page}
            totalPages={ordersQuery.data.total_pages}
            total={ordersQuery.data.total}
            pageSize={ordersQuery.data.page_size}
            onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
          />
        )}
      </div>
    </div>
  );
}
