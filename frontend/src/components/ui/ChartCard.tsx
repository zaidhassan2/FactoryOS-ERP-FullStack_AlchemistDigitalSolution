import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeletons";
import { getErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";

interface ChartCardProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  loading?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  error?: unknown;
  onRetry?: () => void;
  children: ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  description,
  actions,
  loading = false,
  empty = false,
  emptyTitle = "No data for this period",
  emptyDescription = "Adjust the filters or check back once records are logged.",
  error,
  onRetry,
  children,
  className,
}: ChartCardProps) {
  return (
    <section className={cn("glass-card rounded-2xl p-5 sm:p-6", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-normal tracking-[-0.015em] text-[#1A1A1A]">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-xs font-light text-[#666157]">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-[260px] w-full rounded-2xl" />
        ) : error ? (
          <ErrorState description={getErrorMessage(error)} onRetry={onRetry} className="py-8" />
        ) : empty ? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            compact
            className="py-8"
          />
        ) : (
          <div className="h-[260px] w-full">{children}</div>
        )}
      </div>
    </section>
  );
}
