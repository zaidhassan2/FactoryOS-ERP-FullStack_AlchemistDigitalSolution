import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Could not load this view",
  description = "Something went wrong while fetching data. Try again in a moment.",
  onRetry,
  retryLabel = "Try again",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "mx-auto flex max-w-md flex-col items-center px-4 py-10 text-center",
        className
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#C2331A]/10 text-[#C2331A]">
        <AlertTriangle className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-normal tracking-[-0.01em] text-[#1A1A1A]">
        {title}
      </h3>
      <p className="mt-1.5 text-sm font-light leading-relaxed text-[#666157]">
        {description}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry}>
          <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
