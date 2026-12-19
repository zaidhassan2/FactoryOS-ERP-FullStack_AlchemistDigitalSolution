import type { Metadata } from "next";
import { RoleHomePlaceholder } from "@/components/RoleHomePlaceholder";

export const metadata: Metadata = { title: "Plant overview | FactoryOS" };

export default function PlantHomePage() {
  return (
    <RoleHomePlaceholder
      title="Plant overview"
      description="Factory-wide performance, trends, and reports."
      areaLabel="Plant manager"
    />
  );
}
