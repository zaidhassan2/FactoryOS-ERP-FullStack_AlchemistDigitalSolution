import type { Metadata } from "next";
import { NewOrderPage } from "./NewOrderPage";

export const metadata: Metadata = {
  title: "New production order | FactoryOS",
  description: "Create a new production order with a server-generated batch code.",
};

export default function NewOrderRoute() {
  return <NewOrderPage />;
}
