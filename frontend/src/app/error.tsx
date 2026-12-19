"use client";

import Link from "next/link";
import { ErrorPageFrame } from "@/components/error-pages/ErrorPageFrame";
import { ErrorPageView } from "@/components/error-pages/ErrorPageView";
import { Button, buttonStyles } from "@/components/ui/Button";

export default function RootRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorPageFrame>
      <ErrorPageView
        slotId="error-500"
        code="500"
        title="Something went wrong"
        description="This page could not be displayed. Try again, or return to the home page."
        actions={
          <>
            <Button onClick={reset}>Try again</Button>
            <Link href="/" className={buttonStyles("secondary")}>
              Back to home
            </Link>
          </>
        }
      />
    </ErrorPageFrame>
  );
}
