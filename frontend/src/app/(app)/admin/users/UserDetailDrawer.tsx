"use client";

import { useEffect, useState } from "react";
import { Pencil, RotateCcw, ShieldOff, KeyRound } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Tabs, TabPanel, type TabItem } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { UserAvatar } from "@/components/UserAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeletons";
import { Pagination } from "@/components/ui/Pagination";
import { useAdminUserDetail, useUserActivity } from "@/hooks/useAdmin";
import { formatPlantDateTime } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import { getErrorMessage } from "@/lib/api-error";
import { formatShift } from "@/lib/utils";
import type { UserWithRelations } from "@/types/domain";

const TABS: readonly TabItem[] = [
  { key: "profile", label: "Profile" },
  { key: "activity", label: "Activity" },
];
const ACTIVITY_PAGE_SIZE = 5;

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#1A1A1A]/6 py-2.5 last:border-b-0">
      <dt className="shrink-0 text-xs text-[#666157]">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-light text-[#1A1A1A] [overflow-wrap:anywhere]">
        {value}
      </dd>
    </div>
  );
}

interface UserDetailDrawerProps {
  user: UserWithRelations | null;
  onClose: () => void;
  onEdit: (user: UserWithRelations) => void;
  onResetPassword: (user: UserWithRelations) => void;
  onDeactivate: (user: UserWithRelations) => void;
  onReactivate: (user: UserWithRelations) => void;
}

export function UserDetailDrawer({
  user,
  onClose,
  onEdit,
  onResetPassword,
  onDeactivate,
  onReactivate,
}: UserDetailDrawerProps) {
  const [tab, setTab] = useState("profile");
  const [activityPage, setActivityPage] = useState(1);
  const detailQuery = useAdminUserDetail(user?.id);
  const activity = useUserActivity(
    user?.id,
    { page: activityPage, page_size: ACTIVITY_PAGE_SIZE },
    tab === "activity",
  );

  useEffect(() => {
    setTab("profile");
    setActivityPage(1);
  }, [user?.id]);

  const detail = detailQuery.data ?? user;

  return (
    <Drawer
      open={Boolean(user)}
      onClose={onClose}
      title={detail?.full_name ?? "User details"}
      description={detail?.email}
      side="right"
      footer={
        detail ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => onEdit(detail)}>
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Edit
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onResetPassword(detail)}>
              <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Reset password
            </Button>
            {detail.is_active ? (
              <Button variant="danger" size="sm" onClick={() => onDeactivate(detail)}>
                <ShieldOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Deactivate
              </Button>
            ) : (
              <Button size="sm" onClick={() => onReactivate(detail)}>
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Reactivate
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {!detail ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-sand/40 bg-white/45 p-4">
            <UserAvatar name={detail.full_name} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-base font-normal text-[#1A1A1A]">{detail.full_name}</p>
              <p className="truncate text-xs font-light text-[#666157]">
                {ROLE_LABELS[detail.role]}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <StatusBadge status={detail.is_active ? "active" : "inactive"} />
                {detail.must_change_password && (
                  <StatusBadge status="submitted" label="Must change password" />
                )}
              </div>
            </div>
          </div>

          <Tabs
            tabs={TABS}
            activeKey={tab}
            onChange={setTab}
            ariaLabel="User detail sections"
            idPrefix="user-detail"
          />

          {tab === "profile" && (
            <TabPanel
              id="user-detail-panel-profile"
              labelledBy="user-detail-tab-profile"
              className="rounded-2xl border border-sand/40 bg-white/35 px-4 py-2"
            >
              {detailQuery.isLoading ? (
                <div className="space-y-3 py-3">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Skeleton key={index} className="h-4 w-full" />
                  ))}
                </div>
              ) : detailQuery.error ? (
                <ErrorState
                  description={getErrorMessage(detailQuery.error)}
                  onRetry={() => void detailQuery.refetch()}
                  className="py-6"
                />
              ) : (
                <dl>
                  <DetailRow label="Email" value={detail.email} />
                  <DetailRow label="Role" value={ROLE_LABELS[detail.role]} />
                  <DetailRow label="Department" value={detail.department_name ?? "—"} />
                  <DetailRow label="Production line" value={detail.line_name ?? "—"} />
                  <DetailRow label="Supervisor" value={detail.supervisor_name ?? "—"} />
                  <DetailRow label="Shift" value={detail.shift ? formatShift(detail.shift) : "—"} />
                  <DetailRow
                    label="Last login"
                    value={detail.last_login_at ? formatPlantDateTime(detail.last_login_at) : "—"}
                  />
                  <DetailRow label="Created" value={formatPlantDateTime(detail.created_at)} />
                </dl>
              )}
            </TabPanel>
          )}

          {tab === "activity" && (
            <TabPanel
              id="user-detail-panel-activity"
              labelledBy="user-detail-tab-activity"
              className="space-y-3"
            >
              {activity.isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-14 w-full rounded-xl" />
                  ))}
                </div>
              ) : activity.error ? (
                <ErrorState
                  description={getErrorMessage(activity.error)}
                  onRetry={() => void activity.refetch()}
                  className="py-6"
                />
              ) : (activity.data?.items.length ?? 0) === 0 ? (
                <EmptyState
                  title="No activity yet"
                  description="Changes and actions involving this user will appear here."
                  compact
                />
              ) : (
                <>
                  <ul className="space-y-2">
                    {(activity.data?.items ?? []).map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-xl border border-sand/40 bg-white/45 px-3 py-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-light">{entry.action}</p>
                          <time className="text-[11px] text-[#666157]">
                            {formatPlantDateTime(entry.created_at)}
                          </time>
                        </div>
                        <p className="mt-1 text-xs font-light leading-relaxed text-[#666157]">
                          {entry.summary ?? `${entry.action} on ${entry.table_name}`}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <Pagination
                    page={activity.data?.page ?? 1}
                    totalPages={activity.data?.total_pages ?? 1}
                    total={activity.data?.total ?? 0}
                    pageSize={ACTIVITY_PAGE_SIZE}
                    onPageChange={setActivityPage}
                  />
                </>
              )}
            </TabPanel>
          )}
        </div>
      )}
    </Drawer>
  );
}
