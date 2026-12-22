import type { Metadata } from "next";
import { Suspense } from "react";
import { PlantDashboard } from "./PlantDashboard";

export const metadata: Metadata = { title: "Plant overview | FactoryOS" };

export default function PlantHomePage() {
  return (
    <Suspense>
      <PlantDashboard />
    </Suspense>
  );
}
