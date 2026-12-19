import type { Metadata } from "next";
import { OrderDetailView } from "./OrderDetailView";

export const metadata: Metadata = {
  title: "Order details | FactoryOS",
  description: "Review a production order, its output, quality, and stock activity.",
};

interface OrderDetailRouteProps {
  params: Promise<{ id: string }>;
}

export default async function OrderDetailRoute({
  params,
}: OrderDetailRouteProps) {
  const { id } = await params;
  return <OrderDetailView orderId={id} />;
}
