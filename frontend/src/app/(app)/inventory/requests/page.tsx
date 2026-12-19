import type { Metadata } from "next";
import { InventoryRequestsPage } from "./InventoryRequestsPage";

export const metadata: Metadata = { title: "Requests | FactoryOS" };

export default function Page() {
  return <InventoryRequestsPage />;
}
