import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { WorkerHoursPage } from "./WorkerHoursPage";

export const metadata: Metadata = { title: "Hours | FactoryOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkerHoursPage />
    </Suspense>
  );
}
