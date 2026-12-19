import type { Metadata } from "next";
import { RoleHomePlaceholder } from "@/components/RoleHomePlaceholder";

export const metadata: Metadata = { title: "Admin overview | FactoryOS" };

export default function AdminHomePage() {
  return (
    <RoleHomePlaceholder
      title="Admin overview"
      description="Users, organization setup, orders, and audit history."
      areaLabel="Admin / CEO"
    />
  );
}
