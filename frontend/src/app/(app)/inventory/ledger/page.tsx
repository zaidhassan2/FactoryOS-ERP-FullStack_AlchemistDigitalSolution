import type { Metadata } from "next";
import { InventoryLedgerPage } from "./InventoryLedgerPage";

export const metadata: Metadata = { title: "Ledger | FactoryOS" };

export default function Page() {
  return <InventoryLedgerPage />;
}
