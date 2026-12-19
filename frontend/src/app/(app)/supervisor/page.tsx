import type { Metadata } from "next";
import { RoleHomePlaceholder } from "@/components/RoleHomePlaceholder";

export const metadata: Metadata = { title: "Supervisor dashboard | FactoryOS" };

export default function SupervisorHomePage() {
  return (
    <RoleHomePlaceholder
      title="Supervisor dashboard"
      description="Your line, team, assignments, reviews, and requests."
      areaLabel="Line supervisor"
    />
  );
}
