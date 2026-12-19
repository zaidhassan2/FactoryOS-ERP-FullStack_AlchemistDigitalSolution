import type { Metadata } from "next";
import { InventoryStockPage } from "./InventoryStockPage";

export const metadata: Metadata = { title: "Stock | FactoryOS" };

export default function Page() {
  return <InventoryStockPage />;
}
