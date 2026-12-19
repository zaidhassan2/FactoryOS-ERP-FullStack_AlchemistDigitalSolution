import type { Metadata } from "next";
import { RoleHomePlaceholder } from "@/components/RoleHomePlaceholder";

export const metadata: Metadata = { title: "Worker dashboard | FactoryOS" };

export default function WorkerHomePage() {
  return (
    <RoleHomePlaceholder
      title="Worker dashboard"
      description="Your shift, assigned tasks, hours, and output submissions."
      areaLabel="Worker"
    />
  );
}
