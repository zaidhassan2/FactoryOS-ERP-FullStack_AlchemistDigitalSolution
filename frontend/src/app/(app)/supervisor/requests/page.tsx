import type { Metadata } from "next";
import { SupervisorRequestsPage } from "./SupervisorRequestsPage";

export const metadata: Metadata = { title: "Supervisor requests | FactoryOS" };
export default function Page() {
  return <SupervisorRequestsPage />;
}
