import type { Metadata } from "next";
import { QcInspectPage } from "./QcInspectPage";

export const metadata: Metadata = { title: "Inspect batch | FactoryOS" };

export default function Page({ params }: { params: Promise<{ logId: string }> }) {
  return <QcInspectPage params={params} />;
}
