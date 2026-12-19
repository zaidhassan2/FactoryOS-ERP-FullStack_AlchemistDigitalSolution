import type { Metadata } from "next";
import { InventoryDashboard } from "./InventoryDashboard";

export const metadata: Metadata = { title: "Inventory dashboard | FactoryOS" };

export default function InventoryPage() {
  return <InventoryDashboard />;
}
