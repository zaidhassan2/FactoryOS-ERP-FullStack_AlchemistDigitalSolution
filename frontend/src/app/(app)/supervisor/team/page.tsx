import type { Metadata } from "next";
import { SupervisorTeamPage } from "./SupervisorTeamPage";

export const metadata: Metadata = { title: "Supervisor team | FactoryOS" };
export default function Page() {
  return <SupervisorTeamPage />;
}
