"use client";

import Link from "next/link";
import { useInventoryItems } from "@/hooks/useInventory";
import { DataTable } from "@/components/ui/DataTable";
import { WidgetShell } from "@/components/dashboard/WidgetShell";
import { formatNumber } from "@/lib/format";

export function InventoryShortages() {
  const lowStock = useInventoryItems({ page_size: 5, low_stock: true });
  return (
    <div className="glass-card rounded-3xl p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-light">Inventory shortages</h3>
        <Link
          href="/plant/reports"
          className="focus-ring rounded-md text-xs text-[#666157] underline underline-offset-4 hover:text-[#1A1A1A]"
        >
          View reports
        </Link>
      </div>
      <WidgetShell
        loading={lowStock.isLoading}
        error={lowStock.error}
        onRetry={() => void lowStock.refetch()}
        isEmpty={(lowStock.data?.items.length ?? 0) === 0}
        emptyTitle="No shortages"
        emptyDescription="All items are above their reorder level."
      >
        <DataTable
          columns={[
            {
              key: "name",
              header: "Item",
              render: (row) => (
                <div>
                  <p className="font-light">{row.name}</p>
                  <p className="text-xs text-[#666157]">{row.code}</p>
                </div>
              ),
            },
            {
              key: "on_hand",
              header: "On hand",
              render: (row) => (
                <span className="tabular-nums">{formatNumber(row.quantity_on_hand)}</span>
              ),
            },
            {
              key: "reorder",
              header: "Reorder",
              render: (row) => (
                <span className="tabular-nums">{formatNumber(row.reorder_level)}</span>
              ),
            },
          ]}
          rows={lowStock.data?.items ?? []}
          rowKey={(row) => row.id}
          caption="Low stock items"
        />
      </WidgetShell>
    </div>
  );
}
