import type {
  LineIssueStatus,
  MaterialRequestStatus,
  OrderStatus,
  QcResult,
  RoleKey,
  WorkLogStatus,
} from "@/types/domain";

export type OrderAction = "complete" | "cancel";

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderAction[]> = {
  pending: ["complete", "cancel"],
  in_progress: ["complete", "cancel"],
  completed: [],
  cancelled: [],
};

const ORDER_ACTION_ROLES: Record<OrderAction, readonly RoleKey[]> = {
  complete: ["admin", "dept_head"],
  cancel: ["admin", "dept_head"],
};

export function getAllowedOrderActions(
  role: RoleKey,
  status: OrderStatus
): OrderAction[] {
  return ORDER_TRANSITIONS[status].filter((action) =>
    ORDER_ACTION_ROLES[action].includes(role)
  );
}

export function canTransitionOrder(
  role: RoleKey,
  from: OrderStatus,
  action: OrderAction
): boolean {
  return getAllowedOrderActions(role, from).includes(action);
}

export function canReviewWorkLog(
  role: RoleKey,
  status: WorkLogStatus,
  reviewerId?: string | null,
  workerId?: string | null
): boolean {
  if (status !== "submitted" || (role !== "supervisor" && role !== "admin")) return false;
  return !reviewerId || reviewerId !== workerId;
}

const MATERIAL_REQUEST_TRANSITIONS: Record<
  MaterialRequestStatus,
  readonly MaterialRequestStatus[]
> = {
  requested: ["approved", "rejected"],
  approved: ["issued", "rejected"],
  issued: [],
  rejected: [],
};

export function getAllowedMaterialRequestTransitions(
  role: RoleKey,
  status: MaterialRequestStatus
): MaterialRequestStatus[] {
  if (role !== "inventory_manager" && role !== "admin") return [];
  return [...MATERIAL_REQUEST_TRANSITIONS[status]];
}

export function canTransitionMaterialRequest(
  role: RoleKey,
  from: MaterialRequestStatus,
  to: MaterialRequestStatus
): boolean {
  return getAllowedMaterialRequestTransitions(role, from).includes(to);
}

export function canResolveLineIssue(
  role: RoleKey,
  status: LineIssueStatus
): boolean {
  const allowedRoles: readonly RoleKey[] = [
    "supervisor",
    "dept_head",
    "admin",
  ];
  return status === "open" && allowedRoles.includes(role);
}

export function canEscalateLineIssue(
  role: RoleKey,
  status: LineIssueStatus
): boolean {
  return (
    status === "open" && (role === "supervisor" || role === "admin")
  );
}

export function canRecordQcResult(
  role: RoleKey,
  result: QcResult
): boolean {
  if (role !== "qc_inspector" && role !== "admin") return false;
  return result === "passed" || result === "hold_for_rework" || result === "rejected";
}

export const QC_RESULT_LABELS: Record<QcResult, string> = {
  passed: "QC Passed",
  hold_for_rework: "Hold for rework",
  rejected: "Rejected",
};

export const WORK_LOG_STATUS_LABELS: Record<WorkLogStatus, string> = {
  submitted: "Pending Supervisor Review",
  approved: "Approved",
  rejected: "Rejected",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const MATERIAL_REQUEST_STATUS_LABELS: Record<
  MaterialRequestStatus,
  string
> = {
  requested: "Requested",
  approved: "Approved",
  issued: "Issued",
  rejected: "Rejected",
};

export const LINE_ISSUE_STATUS_LABELS: Record<LineIssueStatus, string> = {
  open: "Open",
  resolved: "Resolved",
};
