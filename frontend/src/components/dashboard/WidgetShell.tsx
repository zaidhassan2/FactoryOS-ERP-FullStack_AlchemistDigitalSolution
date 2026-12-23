import type { ReactNode } from "react";
import { CardSkeleton } from "@/components/ui/Skeletons";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";

interface WidgetShellProps {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  children: ReactNode;
  compact?: boolean;
}

export function WidgetShell({
  loading,
  error,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyDescription,
  children,
  compact = false,
}: WidgetShellProps) {
  if (loading) return <CardSkeleton />;
  if (error) {
    return (
      <ErrorState
        description="This section failed to load. Other widgets are unaffected."
        onRetry={onRetry}
        className={compact ? "py-6" : undefined}
      />
    );
  }
  if (isEmpty) {
    return (
      <EmptyState
        title={emptyTitle ?? "Nothing here"}
        description={emptyDescription}
        compact={compact}
      />
    );
  }
  return <>{children}</>;
}
