"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  UserRoundCheck,
  Users,
  Building2,
  ScrollText,
} from "lucide-react";
import { useAdminSummary } from "@/hooks/useAdmin";
import { useFactoryOverview } from "@/hooks/useAnalytics";
import { todayDateOnly } from "@/lib/dates";
import { formatNumber, formatPlantDate, formatPlantTime } from "@/lib/format";
import { ROLE_KEYS, ROLE_LABELS } from "@/lib/rbac";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { Button, buttonStyles } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeletons";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FactoryOverviewWidgets } from "@/components/dashboard/FactoryOverviewWidgets";

const REFRESH_INTERVAL = 60_000;

function SummaryErrorCard({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="glass-card rounded-2xl p-5">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">{label}</p>
      <ErrorState description="This card failed to load." onRetry={onRetry} className="px-0 py-4" />
    </div>
  );
}

export function AdminDashboard() {
  const today = todayDateOnly();
  const summary = useAdminSummary();
  const overview = useFactoryOverview({ date: today }, REFRESH_INTERVAL);
  const summaryData = summary.data;

  const lastUpdated = useMemo(() => {
    const timestamps = [summary.dataUpdatedAt, overview.dataUpdatedAt].filter((value) => value > 0);
    if (timestamps.length === 0) return null;
    return formatPlantTime(Math.max(...timestamps));
  }, [summary.dataUpdatedAt, overview.dataUpdatedAt]);

  function refreshAll() {
    void summary.refetch();
    void overview.refetch();
  }

  const summaryError = Boolean(summary.error);
  const retrySummary = () => void summary.refetch();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin overview"
        description={`Organization health, access signals, and latest audit activity for ${formatPlantDate(today)}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {lastUpdated && (
              <span className="text-xs text-[#666157]">Last updated {lastUpdated}</span>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={refreshAll}
              loading={summary.isRefetching || overview.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      <section aria-label="Quick actions" className="flex flex-wrap gap-2">
        <Link href="/admin/users?create=1" className={buttonStyles("primary", "sm")}>
          <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Create user
        </Link>
        <Link href="/admin/organization" className={buttonStyles("secondary", "sm")}>
          <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Manage organization
        </Link>
        <Link href="/admin/audit" className={buttonStyles("secondary", "sm")}>
          <ScrollText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          View audit log
        </Link>
      </section>

      <section aria-labelledby="access-health-heading" className="space-y-4">
        <h2 id="access-health-heading" className="text-lg font-light">
          Access & security
        </h2>
        {summaryError ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {["Total users", "Active users", "Must change password", "Failed logins (24h)"].map(
              (label) => (
                <SummaryErrorCard key={label} label={label} onRetry={retrySummary} />
              ),
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total users"
              value={summaryData ? formatNumber(summaryData.total_users) : "—"}
              hint={`${formatNumber(summaryData?.active_users ?? 0)} active · ${formatNumber(summaryData?.inactive_users ?? 0)} inactive`}
              icon={Users}
              loading={summary.isLoading}
            />
            <StatCard
              label="Active users"
              value={summaryData ? formatNumber(summaryData.active_users) : "—"}
              hint="Accounts eligible to sign in"
              icon={UserRoundCheck}
              loading={summary.isLoading}
            />
            <StatCard
              label="Must change password"
              value={summaryData ? formatNumber(summaryData.must_change_password_count) : "—"}
              hint="Active users with a temporary password"
              icon={KeyRound}
              loading={summary.isLoading}
            />
            <StatCard
              label="Failed logins (24h)"
              value={summaryData ? formatNumber(summaryData.failed_logins_24h) : "—"}
              hint="Unsuccessful sign-in attempts"
              icon={ShieldAlert}
              loading={summary.isLoading}
            />
          </div>
        )}

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section
            className="glass-card min-w-0 rounded-2xl p-5"
            aria-labelledby="role-mix-heading"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="role-mix-heading" className="text-base font-normal">
                Users by role
              </h2>
              <Link
                href="/admin/users"
                className="focus-ring rounded-md text-xs text-[#666157] underline underline-offset-4 hover:text-[#1A1A1A]"
              >
                Manage users
              </Link>
            </div>
            {summary.isLoading ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-10 w-full rounded-xl" />
                ))}
              </div>
            ) : summaryError || !summaryData ? (
              <ErrorState
                description="Role counts could not be loaded."
                onRetry={retrySummary}
                className="py-6"
              />
            ) : (
              <ul className="mt-4 space-y-2">
                {ROLE_KEYS.map((role) => (
                  <li
                    key={role}
                    className="flex items-center justify-between gap-3 rounded-xl border border-sand/40 bg-white/45 px-3 py-2 text-sm"
                  >
                    <span className="font-light">{ROLE_LABELS[role]}</span>
                    <span className="tabular-nums text-[#666157]">
                      {formatNumber(summaryData.users_by_role[role])} total ·{" "}
                      {formatNumber(summaryData.active_users_by_role[role])} active
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="glass-card min-w-0 rounded-2xl p-5"
            aria-labelledby="recent-activity-heading"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="recent-activity-heading" className="text-base font-normal">
                Latest audit activity
              </h2>
              <Link
                href="/admin/audit"
                className="focus-ring inline-flex items-center gap-1 rounded-md text-xs text-[#666157] underline underline-offset-4 hover:text-[#1A1A1A]"
              >
                View audit log <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
            {summary.isLoading ? (
              <div className="mt-4 space-y-2">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            ) : summaryError || !summaryData ? (
              <ErrorState
                description="Audit activity could not be loaded."
                onRetry={retrySummary}
                className="py-6"
              />
            ) : summaryData.recent_activity.length === 0 ? (
              <p className="mt-4 text-sm font-light text-[#666157]">
                No audit activity has been recorded yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[#1A1A1A]/8">
                {summaryData.recent_activity.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/70 text-[#1A1A1A]">
                      {entry.action.startsWith("user.") ? (
                        <Users className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      ) : entry.action.startsWith("order.") ? (
                        <ClipboardList
                          className="h-3.5 w-3.5"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="h-3.5 w-3.5"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-light">{entry.action}</p>
                        <StatusBadge
                          status={entry.actor_role}
                          label={ROLE_LABELS[entry.actor_role]}
                        />
                      </div>
                      <p className="mt-0.5 text-xs font-light text-[#666157]">
                        {entry.actor_name} · {formatPlantTime(entry.created_at)}
                      </p>
                      <p className="mt-1 truncate text-xs text-[#666157]">
                        {entry.summary ?? `${entry.action} on ${entry.table_name}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>

      <section aria-labelledby="factory-overview-heading" className="space-y-4">
        <h2 id="factory-overview-heading" className="text-lg font-light">
          Factory overview
        </h2>
        <FactoryOverviewWidgets date={today} overview={overview} />
      </section>
    </div>
  );
}
