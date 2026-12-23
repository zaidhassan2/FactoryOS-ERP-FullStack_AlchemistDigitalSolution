import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { QcHistoryPage } from "./QcHistoryPage";

export const metadata: Metadata = { title: "QC history | FactoryOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QcHistoryPage />
    </Suspense>
  );
}
