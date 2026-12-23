"use client";

import { useDepartmentLineIssues } from "@/hooks/useDepartment";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WidgetShell } from "@/components/dashboard/WidgetShell";
import { formatPlantDateTime } from "@/lib/format";
import type { LineIssueWithRelations } from "@/types/domain";

export function EscalatedIssues() {
  const escalatedIssues = useDepartmentLineIssues({
    status: "open",
    escalated: true,
    page_size: 5,
  });
  return (
    <div className="glass-card rounded-3xl p-6">
      <h3 className="mb-4 text-lg font-light">Escalated issues</h3>
      <WidgetShell
        loading={escalatedIssues.isLoading}
        error={escalatedIssues.error}
        onRetry={() => void escalatedIssues.refetch()}
        isEmpty={(escalatedIssues.data?.items.length ?? 0) === 0}
        emptyTitle="No escalated issues"
        emptyDescription="Escalated line issues across the factory will appear here."
      >
        <ul className="space-y-2">
          {(escalatedIssues.data?.items ?? []).map((issue: LineIssueWithRelations) => (
            <li
              key={issue.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-sand/40 bg-white/50 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-light">
                  {issue.title ?? issue.issue_type.replace(/_/g, " ")}
                </p>
                <p className="text-xs text-[#666157]">
                  {issue.line_name} · {formatPlantDateTime(issue.created_at)}
                </p>
              </div>
              <StatusBadge status={issue.severity} />
            </li>
          ))}
        </ul>
      </WidgetShell>
    </div>
  );
}
