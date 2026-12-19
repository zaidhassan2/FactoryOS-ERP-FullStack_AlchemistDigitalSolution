import type { ReactNode } from "react";
import { ImageSlot } from "@/components/ImageSlot";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-md flex-col items-center px-4 text-center",
        compact ? "py-6" : "py-10",
        className
      )}
    >
      <ImageSlot
        id="empty-generic"
        aspect="1:1"
        className={cn("rounded-2xl", compact ? "w-20" : "w-24 sm:w-28")}
        sizes="112px"
      />
      <h3 className="mt-4 text-base font-normal tracking-[-0.01em] text-[#1A1A1A]">
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 text-sm font-light leading-relaxed text-[#666157]">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
