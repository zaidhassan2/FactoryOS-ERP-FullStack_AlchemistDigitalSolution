import type { Metadata } from "next";
import { SupervisorDashboard } from "./SupervisorDashboard";

export const metadata: Metadata = { title: "Supervisor dashboard | FactoryOS" };

export default function SupervisorPage() {
  return <SupervisorDashboard />;
}
