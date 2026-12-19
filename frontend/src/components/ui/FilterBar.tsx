"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { cn } from "@/lib/utils";

interface FilterBarProps {
  children: ReactNode;
  onReset?: () => void;
  activeFilterCount?: number;
  className?: string;
  title?: string;
}

export function FilterBar({
  children,
  onReset,
  activeFilterCount = 0,
  className,
  title = "Filters",
}: FilterBarProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [sheetOpen, setSheetOpen] = useState(false);

  if (isDesktop) {
    return (
      <section aria-label={title} className={cn("flex flex-wrap items-end gap-3", className)}>
        {children}
        {onReset && activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            Clear filters
          </Button>
        )}
      </section>
    );
  }

  return (
    <div className={className}>
      <Button variant="secondary" size="sm" onClick={() => setSheetOpen(true)}>
        <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        {title}
        {activeFilterCount > 0 && (
          <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1A1A1A] px-1 text-[10px] tabular-nums text-[#F7F4ED]">
            {activeFilterCount}
          </span>
        )}
      </Button>
      <Drawer
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={title}
        side="bottom"
        footer={
          <>
            {onReset && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onReset();
                }}
                disabled={activeFilterCount === 0}
              >
                Clear filters
              </Button>
            )}
            <Button size="sm" onClick={() => setSheetOpen(false)}>
              Done
            </Button>
          </>
        }
      >
        <div className="space-y-4">{children}</div>
      </Drawer>
    </div>
  );
}
