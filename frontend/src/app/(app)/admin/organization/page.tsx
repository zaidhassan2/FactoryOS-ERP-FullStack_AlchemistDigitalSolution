import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { AdminOrganizationPage } from "./AdminOrganizationPage";

export const metadata: Metadata = { title: "Organization | FactoryOS" };

export default function AdminOrganizationRoutePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminOrganizationPage />
    </Suspense>
  );
}
