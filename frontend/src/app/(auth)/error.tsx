"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorPageView } from "@/components/error-pages/ErrorPageView";
import { Button, buttonStyles } from "@/components/ui/Button";

export default function AuthError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <BrandLogo variant="full" tone="dark" />
      </div>
      <main className="flex flex-1 items-center justify-center py-10">
        <ErrorPageView
          slotId="error-500"
          code="500"
          title="This page could not be displayed"
          description="Something went wrong while preparing the sign-in page. Try again, or return to the home page."
          actions={
            <>
              <Button onClick={reset}>Try again</Button>
              <Link href="/" className={buttonStyles("secondary")}>
                Back to home
              </Link>
            </>
          }
        />
      </main>
    </div>
  );
}
