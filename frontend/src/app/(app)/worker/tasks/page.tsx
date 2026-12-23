import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { WorkerTasksPage } from "./WorkerTasksPage";

export const metadata: Metadata = { title: "My tasks | FactoryOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkerTasksPage />
    </Suspense>
  );
}
