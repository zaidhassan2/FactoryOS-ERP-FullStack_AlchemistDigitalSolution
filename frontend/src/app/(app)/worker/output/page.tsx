import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { WorkerOutputPage } from "./WorkerOutputPage";

export const metadata: Metadata = { title: "Submit output | FactoryOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkerOutputPage />
    </Suspense>
  );
}
