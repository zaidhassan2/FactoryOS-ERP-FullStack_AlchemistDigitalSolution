import type { Metadata } from "next";
import { ForbiddenView } from "./ForbiddenView";

export const metadata: Metadata = {
  title: "Access restricted | FactoryOS",
  description: "Your role does not have access to this page.",
};

export default function ForbiddenPage() {
  return <ForbiddenView />;
}
