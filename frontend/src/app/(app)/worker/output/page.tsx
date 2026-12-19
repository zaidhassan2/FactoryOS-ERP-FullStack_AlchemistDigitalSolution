import type { Metadata } from "next";
import { WorkerOutputPage } from "./WorkerOutputPage";

export const metadata: Metadata = { title: "Submit output | FactoryOS" };

export default function Page() {
  return <WorkerOutputPage />;
}
