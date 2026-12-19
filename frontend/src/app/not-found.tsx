import Link from "next/link";
import { ErrorPageFrame } from "@/components/error-pages/ErrorPageFrame";
import { ErrorPageView } from "@/components/error-pages/ErrorPageView";
import { buttonStyles } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <ErrorPageFrame>
      <ErrorPageView
        slotId="error-404"
        code="404"
        title="Page not found"
        description="The page you are looking for does not exist or has moved. Check the address, or return to a page you can open."
        actions={
          <>
            <Link href="/" className={buttonStyles("primary")}>
              Back to home
            </Link>
            <Link href="/login" className={buttonStyles("secondary")}>
              Go to login
            </Link>
          </>
        }
      />
    </ErrorPageFrame>
  );
}
