import type { Metadata } from "next";
import { QcHistoryPage } from "./QcHistoryPage";

export const metadata: Metadata = { title: "QC history | FactoryOS" };

export default function Page() {
  return <QcHistoryPage />;
}
