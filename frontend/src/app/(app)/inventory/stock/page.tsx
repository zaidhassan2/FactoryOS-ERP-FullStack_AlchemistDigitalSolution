import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { InventoryStockPage } from "./InventoryStockPage";

export const metadata: Metadata = { title: "Stock | FactoryOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InventoryStockPage />
    </Suspense>
  );
}
