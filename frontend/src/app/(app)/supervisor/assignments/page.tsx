import type { Metadata } from "next";
import { SupervisorAssignmentsPage } from "./SupervisorAssignmentsPage";

export const metadata: Metadata = {
  title: "Supervisor assignments | FactoryOS",
};
export default function Page() {
  return <SupervisorAssignmentsPage />;
}
