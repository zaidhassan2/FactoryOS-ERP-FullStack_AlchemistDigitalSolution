import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { InventoryLedgerPage } from "./InventoryLedgerPage";

export const metadata: Metadata = { title: "Ledger | FactoryOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InventoryLedgerPage />
    </Suspense>
  );
}
