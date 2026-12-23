import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { AdminUsersPage } from "./AdminUsersPage";

export const metadata: Metadata = { title: "Users | FactoryOS" };

export default function AdminUsersRoutePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminUsersPage />
    </Suspense>
  );
}
