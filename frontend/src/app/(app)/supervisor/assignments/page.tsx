import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { SupervisorAssignmentsPage } from "./SupervisorAssignmentsPage";

export const metadata: Metadata = {
  title: "Supervisor assignments | FactoryOS",
};
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SupervisorAssignmentsPage />
    </Suspense>
  );
}
