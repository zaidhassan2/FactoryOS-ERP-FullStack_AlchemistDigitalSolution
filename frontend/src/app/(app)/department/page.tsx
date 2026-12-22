import type { Metadata } from "next";
import { DepartmentDashboard } from "./DepartmentDashboard";

export const metadata: Metadata = { title: "Department dashboard | FactoryOS" };

export default function DepartmentHomePage() {
  return <DepartmentDashboard />;
}
