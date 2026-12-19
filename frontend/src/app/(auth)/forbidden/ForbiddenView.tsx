"use client";

import Link from "next/link";
import { ErrorPageFrame } from "@/components/error-pages/ErrorPageFrame";
import { ErrorPageView } from "@/components/error-pages/ErrorPageView";
import { buttonStyles } from "@/components/ui/Button";

export function ForbiddenView() {
  return (
    <ErrorPageFrame>
      <ErrorPageView
        slotId="error-403"
        code="403"
        title="Access restricted"
        description="Your role does not have access to this page. If you believe you need access, contact your administrator."
        actions={
          <>
            <Link href="/dashboard" className={buttonStyles("primary")}>
              Back to my dashboard
            </Link>
            <Link href="/" className={buttonStyles("secondary")}>
              Back to home
            </Link>
          </>
        }
      />
    </ErrorPageFrame>
  );
}
