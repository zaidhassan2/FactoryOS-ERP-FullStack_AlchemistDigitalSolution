import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { TableSkeleton } from "@/components/ui/Skeletons";
import { getErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  className?: string;
  hideOnMobile?: boolean;
}

export interface TableSort {
  key: string;
  order: "asc" | "desc";
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  sort?: TableSort | null;
  onSortChange?: (key: string) => void;
  onRowClick?: (row: T) => void;
  caption?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error,
  onRetry,
  emptyTitle = "Nothing here yet",
  emptyDescription = "Records will appear here once they are created.",
  emptyAction,
  sort,
  onSortChange,
  onRowClick,
  caption = "Data table",
  className,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className={className}>
        <TableSkeleton rows={5} columns={Math.min(Math.max(columns.length, 2), 5)} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={cn("glass-card rounded-2xl p-4", className)}>
        <ErrorState description={getErrorMessage(error)} onRetry={onRetry} />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className={cn("glass-card rounded-2xl", className)}>
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      </div>
    );
  }

  const alignClass = (align: DataTableColumn<T>["align"]) =>
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";

  return (
    <div className={className}>
      <div className="glass-card hidden overflow-hidden rounded-2xl md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-[#1A1A1A]/8">
                {columns.map((column) => {
                  const isSorted = sort?.key === column.key;
                  const ariaSort = isSorted
                    ? sort.order === "asc"
                      ? "ascending"
                      : "descending"
                    : column.sortable
                      ? "none"
                      : undefined;
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={ariaSort}
                      className={cn(
                        "px-4 py-3 text-xs font-medium uppercase tracking-[0.06em] text-[#666157]",
                        alignClass(column.align),
                        column.className,
                      )}
                    >
                      {column.sortable && onSortChange ? (
                        <button
                          type="button"
                          onClick={() => onSortChange(column.key)}
                          className="focus-ring inline-flex items-center gap-1.5 rounded-md text-inherit uppercase tracking-[0.06em] hover:text-[#1A1A1A]"
                        >
                          {column.header}
                          {isSorted ? (
                            sort?.order === "asc" ? (
                              <ArrowUp
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            ) : (
                              <ArrowDown
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )
                          ) : (
                            <ArrowUpDown
                              className="h-3.5 w-3.5 opacity-50"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      ) : (
                        column.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    "border-b border-[#1A1A1A]/5 transition-colors last:border-b-0 hover:bg-white/40",
                    onRowClick && "focus-ring cursor-pointer",
                  )}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn(
                        "px-4 py-3.5 align-middle font-light text-[#1A1A1A]",
                        alignClass(column.align),
                        column.className,
                      )}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ul className="space-y-3 md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            tabIndex={onRowClick ? 0 : undefined}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            onKeyDown={
              onRowClick
                ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onRowClick(row);
                    }
                  }
                : undefined
            }
            className={cn("glass-card rounded-2xl p-4", onRowClick && "focus-ring cursor-pointer")}
          >
            <dl className="space-y-2.5">
              {columns
                .filter((column) => !column.hideOnMobile)
                .map((column) => (
                  <div key={column.key} className="flex items-start justify-between gap-3 text-sm">
                    <dt className="shrink-0 text-xs text-[#666157]">{column.header}</dt>
                    <dd className="min-w-0 text-right font-light text-[#1A1A1A] [overflow-wrap:anywhere]">
                      {column.render(row)}
                    </dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
