import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { AdminAuditPage } from "./AdminAuditPage";

export const metadata: Metadata = { title: "Audit log | FactoryOS" };

export default function AdminAuditRoutePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminAuditPage />
    </Suspense>
  );
}
