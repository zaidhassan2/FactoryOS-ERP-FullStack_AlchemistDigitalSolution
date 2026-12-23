import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { SupervisorTeamPage } from "./SupervisorTeamPage";

export const metadata: Metadata = { title: "Supervisor team | FactoryOS" };
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SupervisorTeamPage />
    </Suspense>
  );
}
