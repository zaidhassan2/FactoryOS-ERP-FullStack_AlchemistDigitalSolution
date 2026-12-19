import type { Metadata } from "next";
import { WorkerHoursPage } from "./WorkerHoursPage";

export const metadata: Metadata = { title: "Hours | FactoryOS" };

export default function Page() {
  return <WorkerHoursPage />;
}
