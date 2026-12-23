import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { OrdersListPage } from "./OrdersListPage";

export const metadata: Metadata = {
  title: "Production orders | FactoryOS",
  description: "Track production orders, batches, and due dates.",
};

export default function OrdersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrdersListPage />
    </Suspense>
  );
}
