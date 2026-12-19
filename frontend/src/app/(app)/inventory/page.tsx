import type { Metadata } from "next";
import { RoleHomePlaceholder } from "@/components/RoleHomePlaceholder";

export const metadata: Metadata = { title: "Inventory dashboard | FactoryOS" };

export default function InventoryHomePage() {
  return (
    <RoleHomePlaceholder
      title="Inventory dashboard"
      description="Stock health, requests, receiving, and ledger activity."
      areaLabel="Inventory"
    />
  );
}
