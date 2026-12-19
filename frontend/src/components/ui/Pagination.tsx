"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (total <= 0) return null;
  const safeTotalPages = Math.max(1, totalPages);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  const pageNumbers: number[] = [];
  const windowStart = Math.max(1, Math.min(page - 1, safeTotalPages - 2));
  const windowEnd = Math.min(safeTotalPages, windowStart + 2);
  for (let current = windowStart; current <= windowEnd; current += 1) {
    pageNumbers.push(current);
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center justify-between gap-3 sm:flex-row"
    >
      <p className="text-xs font-light text-[#666157]">
        Showing <span className="tabular-nums">{start}</span>–
        <span className="tabular-nums">{end}</span> of{" "}
        <span className="tabular-nums">{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Previous
        </Button>
        <div className="flex items-center gap-1">
          {pageNumbers.map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              onClick={() => onPageChange(pageNumber)}
              aria-current={pageNumber === page ? "page" : undefined}
              aria-label={`Page ${pageNumber}`}
              className={
                pageNumber === page
                  ? "focus-ring inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[#1A1A1A] px-2 text-xs tabular-nums text-[#F7F4ED]"
                  : "focus-ring inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-[#1A1A1A]/10 bg-white/60 px-2 text-xs tabular-nums text-[#1A1A1A] hover:bg-white"
              }
            >
              {pageNumber}
            </button>
          ))}
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= safeTotalPages}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
