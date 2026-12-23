"use client";

import { useEffect, useState } from "react";
import { useQcHistory } from "@/hooks/useQc";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useUrlParams } from "@/hooks/useUrlParams";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Input, FormField } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { FilterBar } from "@/components/ui/FilterBar";
import { formatDateTime } from "@/lib/utils";
import type { QcInspectionWithRelations, QcResult } from "@/types/domain";

const columns: DataTableColumn<QcInspectionWithRelations>[] = [
  {
    key: "batch",
    header: "Batch",
    render: (row) => (
      <div>
        <p className="font-normal">{row.batch_code}</p>
        <p className="text-xs text-[#666157]">{row.sku_name}</p>
      </div>
    ),
  },
  {
    key: "inspector",
    header: "Inspector",
    render: (row) => <span className="font-normal">{row.inspector_name}</span>,
  },
  {
    key: "submitted",
    header: "Submitted",
    render: (row) => <span className="tabular-nums">{row.submitted_units}</span>,
  },
  {
    key: "passed",
    header: "Passed",
    render: (row) => <span className="tabular-nums">{row.passed_units}</span>,
  },
  {
    key: "defective",
    header: "Defective",
    render: (row) => <span className="tabular-nums">{row.defective_units}</span>,
  },
  {
    key: "result",
    header: "Result",
    render: (row) => (
      <div className="space-y-1">
        <StatusBadge status={row.result} />
        {!row.is_latest && (
          <p className="text-xs font-light text-[#666157]">Superseded by re-inspection</p>
        )}
      </div>
    ),
  },
  {
    key: "inspected",
    header: "Inspected",
    render: (row) => <span className="text-xs">{formatDateTime(row.inspected_at)}</span>,
  },
];

export function QcHistoryPage() {
  const { searchParams, setParams, replaceAll } = useUrlParams();
  const batch = searchParams.get("batch") ?? "";
  const resultParam = searchParams.get("result") ?? "";
  const result: QcResult | "" = ["passed", "hold_for_rework", "rejected"].includes(resultParam)
    ? (resultParam as QcResult)
    : "";
  const dateFrom = searchParams.get("date_from") ?? "";
  const dateTo = searchParams.get("date_to") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const [batchInput, setBatchInput] = useState(batch);
  const debouncedBatch = useDebouncedValue(batchInput, 300);

  useEffect(() => {
    setBatchInput(batch);
  }, [batch]);

  useEffect(() => {
    const normalized = debouncedBatch.trim();
    if (normalized !== batch) setParams({ batch: normalized || undefined });
  }, [debouncedBatch, batch, setParams]);

  const query = useQcHistory({
    page,
    page_size: 20,
    batch: batch || undefined,
    result: result || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  });

  function clearFilters() {
    setBatchInput("");
    replaceAll({});
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="QC history"
        description="Past inspections with filters and defect analytics. Only the latest inspection per work log counts; earlier rework holds are marked superseded."
      />
      <FilterBar
        activeFilterCount={
          (batch ? 1 : 0) + (result ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0)
        }
        onReset={clearFilters}
      >
        <FormField label="Batch" htmlFor="qc-batch">
          <Input
            id="qc-batch"
            value={batchInput}
            onChange={(event) => setBatchInput(event.target.value)}
            placeholder="Batch code"
          />
        </FormField>
        <Select
          hideLabel
          label="Result"
          id="qc-result"
          value={result}
          onChange={(event) => setParams({ result: event.target.value || undefined })}
          options={[
            { value: "", label: "All results" },
            { value: "passed", label: "Passed" },
            { value: "hold_for_rework", label: "Hold for rework" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
        <FormField label="From" htmlFor="qc-from">
          <Input
            id="qc-from"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => setParams({ date_from: event.target.value || undefined })}
          />
        </FormField>
        <FormField label="To" htmlFor="qc-to">
          <Input
            id="qc-to"
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => setParams({ date_to: event.target.value || undefined })}
          />
        </FormField>
      </FilterBar>
      <DataTable
        columns={columns}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        emptyTitle="No inspections found"
        emptyDescription="Inspections will appear here after QC reviews."
        caption="QC inspection history"
      />
      <Pagination
        page={page}
        totalPages={query.data?.total_pages ?? 0}
        total={query.data?.total ?? 0}
        pageSize={20}
        onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
      />
    </div>
  );
}
