import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { InventoryRequestsPage } from "./InventoryRequestsPage";

export const metadata: Metadata = { title: "Requests | FactoryOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InventoryRequestsPage />
    </Suspense>
  );
}
