import type { Metadata } from "next";
import { AccountView } from "./AccountView";

export const metadata: Metadata = {
  title: "Account | FactoryOS",
  description: "View your profile and change your password.",
};

export default function AccountPage() {
  return <AccountView />;
}
