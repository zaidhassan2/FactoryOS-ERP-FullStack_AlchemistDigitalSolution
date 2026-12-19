import type { Metadata } from "next";
import { WorkerDashboard } from "./WorkerDashboard";

export const metadata: Metadata = { title: "Worker dashboard | FactoryOS" };

export default function WorkerPage() {
  return <WorkerDashboard />;
}
