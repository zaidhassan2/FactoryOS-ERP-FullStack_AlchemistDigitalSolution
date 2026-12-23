"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pencil, Plus, RotateCcw, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { FormField, Input } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Pagination } from "@/components/ui/Pagination";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ImageSlot } from "@/components/ImageSlot";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useSkus, useDepartments } from "@/hooks/useOrganization";
import { useUpdateSku } from "@/hooks/useAdmin";
import { formatNumber } from "@/lib/format";
import { SkuFormModal } from "./SkuFormModal";
import type { ProductSkuWithRelations } from "@/types/domain";

const PAGE_SIZE = 10;
const UNIT_LABELS: Record<string, string> = {
  pcs: "Pieces",
  kg: "Kilograms",
  m: "Metres",
  box: "Boxes",
  litre: "Litres",
};

interface StatusTarget {
  sku: ProductSkuWithRelations;
  nextActive: boolean;
}

export function SkusTab() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const departmentId = searchParams.get("department_id") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const [searchInput, setSearchInput] = useState(q);
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const departments = useDepartments(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editSku, setEditSku] = useState<ProductSkuWithRelations | null>(null);
  const [statusTarget, setStatusTarget] = useState<StatusTarget | null>(null);
  const updateSku = useUpdateSku();

  function setParams(patch: Record<string, string | undefined>, resetPage = true) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    if (resetPage && !("page" in patch)) params.delete("page");
    const qs = params.toString();
    router.replace(`/admin/organization${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  useEffect(() => {
    const normalized = debouncedSearch.trim();
    if (normalized !== q) setParams({ q: normalized || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, q]);

  const query = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      search: q || undefined,
      department_id: departmentId || undefined,
      include_inactive: true,
    }),
    [page, q, departmentId],
  );
  const skusQuery = useSkus(query);
  const rows = skusQuery.data?.items ?? [];
  const activeFilterCount = [q, departmentId].filter(Boolean).length;

  function clearFilters() {
    setSearchInput("");
    const params = new URLSearchParams(searchParams.toString());
    params.delete("q");
    params.delete("department_id");
    params.delete("page");
    const qs = params.toString();
    router.replace(`/admin/organization${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  function confirmStatusChange() {
    if (!statusTarget) return;
    updateSku.mutate(
      {
        id: statusTarget.sku.id,
        payload: { is_active: statusTarget.nextActive },
      },
      {
        onSuccess: () => {
          setStatusTarget(null);
          updateSku.reset();
        },
      },
    );
  }

  const columns: DataTableColumn<ProductSkuWithRelations>[] = [
    {
      key: "sku",
      header: "SKU",
      render: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          <ImageSlot
            id="sku-thumbnail"
            aspect="1:1"
            compact
            sizes="40px"
            className="sku-thumbnail h-10 w-10 shrink-0"
          />
          <div className="min-w-0">
            <p className="truncate font-normal text-[#1A1A1A]">{row.name}</p>
            <p className="font-mono text-xs text-[#666157]">{row.code}</p>
          </div>
        </div>
      ),
    },
    {
      key: "unit",
      header: "Unit",
      render: (row) => <span>{UNIT_LABELS[row.unit] ?? row.unit}</span>,
    },
    {
      key: "department",
      header: "Department",
      render: (row) => <span>{row.department_name || "—"}</span>,
    },
    {
      key: "default_daily_target",
      header: "Daily target",
      align: "right",
      render: (row) => (
        <span className="tabular-nums">{formatNumber(row.default_daily_target)}</span>
      ),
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
          <Button variant="secondary" size="sm" onClick={() => setEditSku(row)}>
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Edit
          </Button>
          {row.is_active ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStatusTarget({ sku: row, nextActive: false })}
            >
              <ShieldOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Deactivate
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setStatusTarget({ sku: row, nextActive: true })}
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
      <FilterBar title="SKU filters" activeFilterCount={activeFilterCount} onReset={clearFilters}>
        <FormField label="Search SKUs" htmlFor="skus-search" className="min-w-[13rem] flex-1">
          <Input
            id="skus-search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Name or code"
            className="sm:w-64"
          />
        </FormField>
        <div className="w-full sm:w-56">
          <Select
            label="Department"
            hideLabel
            id="skus-department-filter"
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
      </FilterBar>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-light text-[#666157]">
          {skusQuery.data ? `${formatNumber(skusQuery.data.total)} SKUs` : "Loading SKUs…"}
        </p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Add SKU
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={skusQuery.isLoading}
        error={skusQuery.error}
        onRetry={() => void skusQuery.refetch()}
        caption="Product SKUs"
        emptyTitle={activeFilterCount > 0 ? "No SKUs match these filters" : "No SKUs yet"}
        emptyDescription={
          activeFilterCount > 0
            ? "Try a different search or clear the filters."
            : "Create your first SKU with a code, unit, department, and daily target."
        }
        emptyAction={
          activeFilterCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              Add SKU
            </Button>
          )
        }
      />

      {skusQuery.data && skusQuery.data.total > 0 && (
        <Pagination
          page={skusQuery.data.page}
          totalPages={skusQuery.data.total_pages}
          total={skusQuery.data.total}
          pageSize={PAGE_SIZE}
          onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
        />
      )}

      <SkuFormModal
        open={createOpen}
        mode="create"
        defaultDepartmentId={departmentId || undefined}
        onClose={() => setCreateOpen(false)}
      />
      {editSku && <SkuFormModal open mode="edit" sku={editSku} onClose={() => setEditSku(null)} />}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => {
          if (!updateSku.isPending) setStatusTarget(null);
        }}
        onConfirm={confirmStatusChange}
        title={
          statusTarget?.nextActive
            ? `Reactivate ${statusTarget.sku.name}?`
            : `Deactivate ${statusTarget?.sku.name ?? "SKU"}?`
        }
        description={
          statusTarget?.nextActive
            ? "The SKU becomes available again for new orders and planning."
            : "Deactivation is blocked while the SKU has open orders. Historical records remain available."
        }
        confirmLabel={statusTarget?.nextActive ? "Reactivate SKU" : "Deactivate SKU"}
        destructive={!statusTarget?.nextActive}
        pending={updateSku.isPending}
      />
    </div>
  );
}
