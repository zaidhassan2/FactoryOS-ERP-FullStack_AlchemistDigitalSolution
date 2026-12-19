import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeletons";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  loading?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  loading = false,
  className,
}: StatCardProps) {
  if (loading) {
    return (
      <div className={cn("glass-card rounded-2xl p-5", className)} aria-hidden="true">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-9 w-28" />
        <Skeleton className="mt-3 h-3 w-32" />
      </div>
    );
  }

  return (
    <article className={cn("glass-card rounded-2xl p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
          {label}
        </p>
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/70 text-[#1A1A1A]">
            <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-3 text-3xl font-light tabular-nums tracking-[-0.02em] text-[#1A1A1A]">
        {value}
      </p>
      {hint && <p className="mt-2 text-xs font-light text-[#666157]">{hint}</p>}
    </article>
  );
}
