"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useInventoryItems, useReceiveSupply } from "@/hooks/useInventory";
import {
  receiveSupplyFormSchema,
  type ReceiveSupplyFormValues,
  type ReceiveSupplyPayload,
} from "@/lib/validation/inventory";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FormField, Input, Textarea, formFieldDescribedBy } from "@/components/ui/FormField";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ImageSlot } from "@/components/ImageSlot";
import type { InventoryItemWithRelations } from "@/types/domain";

const columns: DataTableColumn<InventoryItemWithRelations>[] = [
  {
    key: "item",
    header: "Item",
    render: (row) => (
      <div className="flex items-center gap-3">
        <ImageSlot id="inventory-item-thumbnail" aspect="1/1" className="h-10 w-10 rounded-lg" />
        <div>
          <p className="font-normal">{row.name}</p>
          <p className="text-xs text-[#666157]">{row.code}</p>
        </div>
      </div>
    ),
  },
  {
    key: "type",
    header: "Type",
    render: (row) => <StatusBadge status={row.item_type} />,
  },
  {
    key: "quantity",
    header: "On hand",
    render: (row) => (
      <span
        className={`tabular-nums ${row.quantity_on_hand <= row.reorder_level ? "text-[#C2331A] font-medium" : ""}`}
      >
        {row.quantity_on_hand} {row.unit}
      </span>
    ),
  },
  {
    key: "reorder",
    header: "Reorder level",
    render: (row) => (
      <span className="tabular-nums">
        {row.reorder_level} {row.unit}
      </span>
    ),
  },
  {
    key: "location",
    header: "Location",
    render: (row) => <span className="text-xs">{row.location ?? "—"}</span>,
  },
];

function ReceiveSupplyButton({ item }: { item: InventoryItemWithRelations }) {
  const [open, setOpen] = useState(false);
  const receive = useReceiveSupply();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ReceiveSupplyFormValues>({
    resolver: zodResolver(receiveSupplyFormSchema),
    defaultValues: { quantity: "1", reference: "", notes: "" },
  });
  if (item.item_type !== "raw_material") return null;
  function onSubmit(values: ReceiveSupplyFormValues) {
    const payload: ReceiveSupplyPayload = {
      quantity: Number(values.quantity),
      reference: values.reference || undefined,
      notes: values.notes || undefined,
    };
    receive.mutate(
      { id: item.id, payload },
      {
        onSuccess: () => {
          toast.success("Supply received");
          setOpen(false);
          reset();
        },
        onError: (error) => {
          if (
            !applyServerFieldErrors(error, setError as (field: string, message: string) => void)
          ) {
            toast.error(getErrorMessage(error));
          }
        },
      },
    );
  }
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        Receive supply
      </Button>
      <Modal
        open={open}
        onClose={() => !receive.isPending && setOpen(false)}
        title="Receive supply"
        description={`Add stock for ${item.name}.`}
        dismissible={!receive.isPending}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={receive.isPending}>
              Cancel
            </Button>
            <Button type="submit" form={`receive-${item.id}`} loading={receive.isPending}>
              Receive
            </Button>
          </>
        }
      >
        <form id={`receive-${item.id}`} onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            label="Quantity"
            htmlFor={`qty-${item.id}`}
            error={errors.quantity?.message}
            required
          >
            <Input
              id={`qty-${item.id}`}
              type="number"
              min={1}
              {...register("quantity")}
              invalid={Boolean(errors.quantity)}
            />
          </FormField>
          <FormField label="Reference" htmlFor={`ref-${item.id}`} error={errors.reference?.message}>
            <Input
              id={`ref-${item.id}`}
              {...register("reference")}
              invalid={Boolean(errors.reference)}
              placeholder="PO or delivery reference"
            />
          </FormField>
          <FormField label="Notes" htmlFor={`notes-${item.id}`} error={errors.notes?.message}>
            <Textarea
              id={`notes-${item.id}`}
              rows={3}
              {...register("notes")}
              invalid={Boolean(errors.notes)}
              aria-describedby={formFieldDescribedBy(`notes-${item.id}`, errors.notes?.message)}
            />
          </FormField>
        </form>
      </Modal>
    </>
  );
}

const actionColumn: DataTableColumn<InventoryItemWithRelations> = {
  key: "actions",
  header: "Actions",
  align: "right",
  render: (row) => <ReceiveSupplyButton item={row} />,
};

export function InventoryStockPage() {
  const [tab, setTab] = useState<"raw" | "finished">("raw");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [lowStock, setLowStock] = useState(false);

  const query = useInventoryItems({
    page,
    page_size: 20,
    item_type: tab === "raw" ? "raw_material" : "finished_good",
    search: search || undefined,
    low_stock: lowStock || undefined,
  });

  const columnsWithActions = tab === "raw" ? [...columns, actionColumn] : columns;

  return (
    <div className="space-y-6">
      <PageHeader title="Stock" description="Raw materials and finished goods inventory." />
      <div className="flex gap-2" role="tablist" aria-label="Stock types">
        <Button
          variant={tab === "raw" ? "primary" : "secondary"}
          size="sm"
          onClick={() => {
            setTab("raw");
            setPage(1);
          }}
        >
          Raw materials
        </Button>
        <Button
          variant={tab === "finished" ? "primary" : "secondary"}
          size="sm"
          onClick={() => {
            setTab("finished");
            setPage(1);
          }}
        >
          Finished goods
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <FormField label="Search" htmlFor="stock-search">
          <Input
            id="stock-search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Name, code, or location"
            className="max-w-xs"
          />
        </FormField>
        <label className="flex items-center gap-2 text-sm text-[#1A1A1A]">
          <input
            type="checkbox"
            checked={lowStock}
            onChange={(event) => {
              setLowStock(event.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-[#1A1A1A]/20"
          />
          Low stock only
        </label>
      </div>
      <DataTable
        columns={columnsWithActions}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        emptyTitle="No items found"
        emptyDescription={
          tab === "raw"
            ? "Raw materials will appear here."
            : "Finished goods will appear after QC-passed batches are received."
        }
        caption="Inventory stock"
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
