import type { Metadata } from "next";
import { QcDashboard } from "./QcDashboard";

export const metadata: Metadata = { title: "QC dashboard | FactoryOS" };

export default function QcPage() {
  return <QcDashboard />;
}
