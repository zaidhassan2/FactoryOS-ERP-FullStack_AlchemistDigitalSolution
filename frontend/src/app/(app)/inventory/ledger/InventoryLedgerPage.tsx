"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  useStockMovements,
  useDispatchLogs,
  useCreateDispatchLog,
  useInventoryItems,
} from "@/hooks/useInventory";
import {
  createDispatchLogFormSchema,
  type CreateDispatchLogFormValues,
  type CreateDispatchLogPayload,
} from "@/lib/validation/inventory";
import { useUrlParams } from "@/hooks/useUrlParams";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input, Textarea, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { FilterBar } from "@/components/ui/FilterBar";
import { formatDateTime } from "@/lib/utils";
import type {
  StockMovementWithRelations,
  DispatchLogWithRelations,
  StockMovementType,
} from "@/types/domain";

const movementColumns: DataTableColumn<StockMovementWithRelations>[] = [
  {
    key: "item",
    header: "Item",
    render: (row) => (
      <div>
        <p>{row.item_name}</p>
        <p className="text-xs text-[#666157]">{row.item_code}</p>
      </div>
    ),
  },
  {
    key: "type",
    header: "Type",
    render: (row) => <StatusBadge status={row.movement_type} />,
  },
  {
    key: "quantity",
    header: "Quantity",
    render: (row) => <span className="tabular-nums">{row.quantity}</span>,
  },
  {
    key: "reference",
    header: "Reference",
    render: (row) => <span className="text-xs">{row.batch_code ?? row.reference_type}</span>,
  },
  {
    key: "recorded",
    header: "Recorded by",
    render: (row) => <span className="text-xs">{row.recorder_name}</span>,
  },
  {
    key: "date",
    header: "Date",
    render: (row) => <span className="text-xs">{formatDateTime(row.created_at)}</span>,
  },
];

const dispatchColumns: DataTableColumn<DispatchLogWithRelations>[] = [
  {
    key: "item",
    header: "Item",
    render: (row) => (
      <div>
        <p>{row.item_name}</p>
        <p className="text-xs text-[#666157]">{row.item_code}</p>
      </div>
    ),
  },
  {
    key: "quantity",
    header: "Quantity",
    render: (row) => (
      <span className="tabular-nums">
        {row.quantity} {row.sku_name ? "" : ""}
      </span>
    ),
  },
  {
    key: "destination",
    header: "Destination",
    render: (row) => <span className="font-normal">{row.destination}</span>,
  },
  {
    key: "reference",
    header: "Reference",
    render: (row) => <span className="text-xs">{row.reference ?? "—"}</span>,
  },
  {
    key: "recorded",
    header: "Recorded by",
    render: (row) => <span className="text-xs">{row.recorder_name}</span>,
  },
  {
    key: "date",
    header: "Date",
    render: (row) => <span className="text-xs">{formatDateTime(row.dispatched_at)}</span>,
  },
];

function DispatchForm() {
  const [open, setOpen] = useState(false);
  const create = useCreateDispatchLog();
  const items = useInventoryItems({
    page_size: 100,
    item_type: "finished_good",
  });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateDispatchLogFormValues>({
    resolver: zodResolver(createDispatchLogFormSchema),
    defaultValues: {
      inventory_item_id: "",
      quantity: "1",
      destination: "",
      reference: "",
      notes: "",
      dispatched_at: "",
    },
  });
  function onSubmit(values: CreateDispatchLogFormValues) {
    const payload: CreateDispatchLogPayload = {
      inventory_item_id: values.inventory_item_id,
      quantity: Number(values.quantity),
      destination: values.destination,
      reference: values.reference || undefined,
      notes: values.notes || undefined,
      dispatched_at: values.dispatched_at || undefined,
    };
    create.mutate(payload, {
      onSuccess: () => {
        toast.success("Dispatch recorded");
        setOpen(false);
        reset();
      },
      onError: (error) => {
        if (!applyServerFieldErrors(error, setError as (field: string, message: string) => void)) {
          toast.error(getErrorMessage(error));
        }
      },
    });
  }
  return (
    <>
      <Button onClick={() => setOpen(true)}>Record dispatch</Button>
      <Modal
        open={open}
        onClose={() => !create.isPending && setOpen(false)}
        title="Record dispatch"
        description="Record a finished goods dispatch."
        dismissible={!create.isPending}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" form="dispatch-form" loading={create.isPending}>
              Record
            </Button>
          </>
        }
      >
        <form id="dispatch-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            label="Item"
            htmlFor="dispatch-item"
            error={errors.inventory_item_id?.message}
            required
          >
            <Select
              id="dispatch-item"
              {...register("inventory_item_id")}
              invalid={Boolean(errors.inventory_item_id)}
              options={(items.data?.items ?? []).map((item) => ({
                value: item.id,
                label: `${item.name} (${item.quantity_on_hand} ${item.unit})`,
              }))}
              placeholder="Choose an item"
            />
          </FormField>
          <FormField
            label="Quantity"
            htmlFor="dispatch-qty"
            error={errors.quantity?.message}
            required
          >
            <Input
              id="dispatch-qty"
              type="number"
              min={1}
              {...register("quantity")}
              invalid={Boolean(errors.quantity)}
            />
          </FormField>
          <FormField
            label="Destination"
            htmlFor="dispatch-dest"
            error={errors.destination?.message}
            required
          >
            <Input
              id="dispatch-dest"
              {...register("destination")}
              invalid={Boolean(errors.destination)}
              placeholder="Customer or location"
            />
          </FormField>
          <FormField label="Reference" htmlFor="dispatch-ref" error={errors.reference?.message}>
            <Input
              id="dispatch-ref"
              {...register("reference")}
              invalid={Boolean(errors.reference)}
              placeholder="Delivery note or PO"
            />
          </FormField>
          <FormField label="Notes" htmlFor="dispatch-notes" error={errors.notes?.message}>
            <Textarea
              id="dispatch-notes"
              rows={3}
              {...register("notes")}
              invalid={Boolean(errors.notes)}
              aria-describedby={formFieldDescribedBy("dispatch-notes", errors.notes?.message)}
            />
          </FormField>
        </form>
      </Modal>
    </>
  );
}

export function InventoryLedgerPage() {
  const { searchParams, setParams } = useUrlParams();
  const tab: "movements" | "dispatches" =
    searchParams.get("tab") === "dispatches" ? "dispatches" : "movements";
  const movementTypeParam = searchParams.get("movement_type") ?? "";
  const movementType: StockMovementType | "" = ["in", "out"].includes(movementTypeParam)
    ? (movementTypeParam as StockMovementType)
    : "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  const movements = useStockMovements({
    page,
    page_size: 20,
    movement_type: movementType || undefined,
  });
  const dispatches = useDispatchLogs({ page, page_size: 20 });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ledger"
        description="Stock movements and dispatch log."
        actions={tab === "dispatches" ? <DispatchForm /> : undefined}
      />
      <Tabs
        tabs={[
          { key: "movements", label: "Stock movements" },
          { key: "dispatches", label: "Dispatch log" },
        ]}
        activeKey={tab}
        onChange={(key) => setParams({ tab: key === "movements" ? undefined : key })}
        ariaLabel="Ledger types"
        variant="pill"
      />
      {tab === "movements" ? (
        <>
          <FilterBar
            activeFilterCount={movementType ? 1 : 0}
            onReset={() => setParams({ movement_type: undefined })}
          >
            <Select
              hideLabel
              label="Movement type"
              id="movement-type"
              value={movementType}
              onChange={(event) => setParams({ movement_type: event.target.value || undefined })}
              options={[
                { value: "", label: "All types" },
                { value: "in", label: "In" },
                { value: "out", label: "Out" },
              ]}
            />
          </FilterBar>
          <DataTable
            columns={movementColumns}
            rows={movements.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={movements.isLoading}
            error={movements.error}
            onRetry={() => void movements.refetch()}
            emptyTitle="No stock movements"
            emptyDescription="Stock movements will appear after inventory transactions."
            caption="Stock movements"
          />
          <Pagination
            page={page}
            totalPages={movements.data?.total_pages ?? 0}
            total={movements.data?.total ?? 0}
            pageSize={20}
            onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
          />
        </>
      ) : (
        <>
          <DataTable
            columns={dispatchColumns}
            rows={dispatches.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={dispatches.isLoading}
            error={dispatches.error}
            onRetry={() => void dispatches.refetch()}
            emptyTitle="No dispatches"
            emptyDescription="Record a dispatch to see it here."
            caption="Dispatch log"
          />
          <Pagination
            page={page}
            totalPages={dispatches.data?.total_pages ?? 0}
            total={dispatches.data?.total ?? 0}
            pageSize={20}
            onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
          />
        </>
      )}
    </div>
  );
}
