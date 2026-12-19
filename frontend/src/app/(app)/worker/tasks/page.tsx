import type { Metadata } from "next";
import { WorkerTasksPage } from "./WorkerTasksPage";

export const metadata: Metadata = { title: "My tasks | FactoryOS" };

export default function Page() {
  return <WorkerTasksPage />;
}
