import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { SupervisorRequestsPage } from "./SupervisorRequestsPage";

export const metadata: Metadata = { title: "Supervisor requests | FactoryOS" };
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SupervisorRequestsPage />
    </Suspense>
  );
}
