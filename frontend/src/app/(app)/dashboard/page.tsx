"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/useAuth";
import { PageSkeleton } from "@/components/ui/Skeletons";

export default function DashboardRedirectPage() {
  const router = useRouter();
  const session = useSession();

  useEffect(() => {
    if (session.data) {
      router.replace(session.data.home_route);
    }
  }, [session.data, router]);

  return <PageSkeleton />;
}
