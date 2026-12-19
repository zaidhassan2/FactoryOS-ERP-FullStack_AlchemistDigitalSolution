import type { Metadata } from "next";
import { RoleHomePlaceholder } from "@/components/RoleHomePlaceholder";

export const metadata: Metadata = { title: "QC dashboard | FactoryOS" };

export default function QcHomePage() {
  return (
    <RoleHomePlaceholder
      title="QC dashboard"
      description="Inspection queue, results, and defect trends."
      areaLabel="Quality control"
    />
  );
}
