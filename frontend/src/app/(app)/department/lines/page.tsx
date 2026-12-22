import type { Metadata } from "next";
import { DepartmentLinesPage } from "./DepartmentLinesPage";

export const metadata: Metadata = { title: "Lines & People | FactoryOS" };

export default function DepartmentLinesRoute() {
  return <DepartmentLinesPage />;
}
