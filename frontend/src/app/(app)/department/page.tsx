import type { Metadata } from "next";
import { RoleHomePlaceholder } from "@/components/RoleHomePlaceholder";

export const metadata: Metadata = { title: "Department dashboard | FactoryOS" };

export default function DepartmentHomePage() {
  return (
    <RoleHomePlaceholder
      title="Department dashboard"
      description="Department orders, line progress, and quality performance."
      areaLabel="Department head"
    />
  );
}
