import Link from "next/link";
import { ErrorPageView } from "@/components/error-pages/ErrorPageView";
import { buttonStyles } from "@/components/ui/Button";

export default function AppNotFound() {
  return (
    <ErrorPageView
      slotId="error-404"
      code="404"
      title="Page not found"
      description="This page does not exist or has moved. Return to your dashboard to keep working."
      actions={
        <>
          <Link href="/dashboard" className={buttonStyles("primary")}>
            Back to dashboard
          </Link>
          <Link href="/" className={buttonStyles("secondary")}>
            Back to home
          </Link>
        </>
      }
    />
  );
}
