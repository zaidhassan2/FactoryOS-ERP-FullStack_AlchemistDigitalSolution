"use client";

import Link from "next/link";
import { ErrorPageView } from "@/components/error-pages/ErrorPageView";
import { Button, buttonStyles } from "@/components/ui/Button";

export default function AppRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorPageView
      slotId="error-500"
      code="500"
      title="This view could not be displayed"
      description="Something went wrong while loading your workspace. Try again, or return to your dashboard."
      actions={
        <>
          <Button onClick={reset}>Try again</Button>
          <Link href="/dashboard" className={buttonStyles("secondary")}>
            Back to dashboard
          </Link>
        </>
      }
    />
  );
}
