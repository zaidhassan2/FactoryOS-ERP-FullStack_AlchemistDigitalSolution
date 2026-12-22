import type { Metadata } from "next";
import { Suspense } from "react";
import { PlantReportsPage } from "./PlantReportsPage";

export const metadata: Metadata = { title: "Factory reports | FactoryOS" };

export default function ReportsPage() {
  return (
    <Suspense>
      <PlantReportsPage />
    </Suspense>
  );
}
