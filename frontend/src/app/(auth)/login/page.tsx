import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Log in | FactoryOS",
  description: "Sign in to FactoryOS with the work account created by your administrator.",
};

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const reason = typeof params.reason === "string" ? params.reason : undefined;
  const nextPath = typeof params.next === "string" ? params.next : undefined;
  return <LoginForm reason={reason} nextPath={nextPath} />;
}
