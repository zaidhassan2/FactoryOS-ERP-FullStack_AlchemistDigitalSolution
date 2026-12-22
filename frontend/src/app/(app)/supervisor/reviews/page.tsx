import type { Metadata } from "next";
import { SupervisorReviewsPage } from "./SupervisorReviewsPage";

export const metadata: Metadata = { title: "Supervisor reviews | FactoryOS" };
export default function Page() {
  return <SupervisorReviewsPage />;
}
