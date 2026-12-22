"use client";

import { useState } from "react";
import { useQcHistory } from "@/hooks/useQc";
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
  const [page, setPage] = useState(1);
  const [batch, setBatch] = useState("");
  const [result, setResult] = useState<QcResult | "">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const query = useQcHistory({
    page,
    page_size: 20,
    batch: batch || undefined,
    result: result || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  });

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
        onReset={() => {
          setBatch("");
          setResult("");
          setDateFrom("");
          setDateTo("");
          setPage(1);
        }}
      >
        <FormField label="Batch" htmlFor="qc-batch">
          <Input
            id="qc-batch"
            value={batch}
            onChange={(event) => {
              setBatch(event.target.value);
              setPage(1);
            }}
            placeholder="Batch code"
          />
        </FormField>
        <Select
          hideLabel
          label="Result"
          id="qc-result"
          value={result}
          onChange={(event) => {
            setResult(event.target.value as QcResult | "");
            setPage(1);
          }}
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
            onChange={(event) => {
              setDateFrom(event.target.value);
              setPage(1);
            }}
          />
        </FormField>
        <FormField label="To" htmlFor="qc-to">
          <Input
            id="qc-to"
            type="date"
            value={dateTo}
            onChange={(event) => {
              setDateTo(event.target.value);
              setPage(1);
            }}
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
        onPageChange={setPage}
      />
    </div>
  );
}
