import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { SupervisorReviewsPage } from "./SupervisorReviewsPage";

export const metadata: Metadata = { title: "Supervisor reviews | FactoryOS" };
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SupervisorReviewsPage />
    </Suspense>
  );
}
