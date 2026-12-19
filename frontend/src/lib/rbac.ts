import type { RoleKey } from "@/types/domain";

export const ROLE_KEYS = [
  "worker",
  "supervisor",
  "qc_inspector",
  "inventory_manager",
  "dept_head",
  "plant_manager",
  "admin",
] as const satisfies readonly RoleKey[];

export const ROLE_LABELS: Record<RoleKey, string> = {
  worker: "Worker",
  supervisor: "Line Supervisor",
  qc_inspector: "QC Inspector",
  inventory_manager: "Inventory Manager",
  dept_head: "Department Head",
  plant_manager: "Plant Manager",
  admin: "Admin / CEO",
};

export const HOME_ROUTES: Record<RoleKey, string> = {
  worker: "/worker",
  supervisor: "/supervisor",
  qc_inspector: "/qc",
  inventory_manager: "/inventory",
  dept_head: "/department",
  plant_manager: "/plant",
  admin: "/admin",
};

export type SidebarIcon =
  | "dashboard"
  | "tasks"
  | "hours"
  | "output"
  | "team"
  | "assignments"
  | "reviews"
  | "requests"
  | "orders"
  | "history"
  | "stock"
  | "ledger"
  | "lines"
  | "reports"
  | "overview"
  | "users"
  | "organization"
  | "audit"
  | "worker"
  | "supervisor"
  | "qc"
  | "inventory"
  | "department"
  | "plant"
  | "issues";

export interface SidebarItem {
  label: string;
  href: string;
  icon: SidebarIcon;
}

export interface SidebarGroup {
  label?: string;
  items: SidebarItem[];
}

export const SIDEBAR_BY_ROLE: Record<RoleKey, SidebarGroup[]> = {
  worker: [
    {
      items: [
        { label: "Dashboard", href: "/worker", icon: "dashboard" },
        { label: "My tasks", href: "/worker/tasks", icon: "tasks" },
        { label: "Hours", href: "/worker/hours", icon: "hours" },
        { label: "Submit output", href: "/worker/output", icon: "output" },
      ],
    },
  ],
  supervisor: [
    {
      items: [
        { label: "Dashboard", href: "/supervisor", icon: "dashboard" },
        { label: "Team", href: "/supervisor/team", icon: "team" },
        { label: "Assignments", href: "/supervisor/assignments", icon: "assignments" },
        { label: "Reviews", href: "/supervisor/reviews", icon: "reviews" },
        { label: "Requests", href: "/supervisor/requests", icon: "requests" },
        { label: "Orders", href: "/orders", icon: "orders" },
      ],
    },
  ],
  qc_inspector: [
    {
      items: [
        { label: "Dashboard", href: "/qc", icon: "dashboard" },
        { label: "History", href: "/qc/history", icon: "history" },
      ],
    },
  ],
  inventory_manager: [
    {
      items: [
        { label: "Dashboard", href: "/inventory", icon: "dashboard" },
        { label: "Stock", href: "/inventory/stock", icon: "stock" },
        { label: "Requests", href: "/inventory/requests", icon: "requests" },
        { label: "Ledger", href: "/inventory/ledger", icon: "ledger" },
      ],
    },
  ],
  dept_head: [
    {
      items: [
        { label: "Dashboard", href: "/department", icon: "dashboard" },
        { label: "Orders", href: "/orders", icon: "orders" },
        { label: "Lines", href: "/department/lines", icon: "lines" },
      ],
    },
  ],
  plant_manager: [
    {
      items: [
        { label: "Overview", href: "/plant", icon: "overview" },
        { label: "Reports", href: "/plant/reports", icon: "reports" },
        { label: "Orders", href: "/orders", icon: "orders" },
      ],
    },
  ],
  admin: [
    {
      label: "Administration",
      items: [
        { label: "Overview", href: "/admin", icon: "overview" },
        { label: "Users", href: "/admin/users", icon: "users" },
        { label: "Organization", href: "/admin/organization", icon: "organization" },
        { label: "Orders", href: "/orders", icon: "orders" },
        { label: "Audit log", href: "/admin/audit", icon: "audit" },
      ],
    },
    {
      label: "All areas · Worker",
      items: [
        { label: "Worker dashboard", href: "/worker", icon: "worker" },
        { label: "My tasks", href: "/worker/tasks", icon: "tasks" },
        { label: "Hours", href: "/worker/hours", icon: "hours" },
        { label: "Submit output", href: "/worker/output", icon: "output" },
      ],
    },
    {
      label: "All areas · Supervisor",
      items: [
        { label: "Supervisor dashboard", href: "/supervisor", icon: "supervisor" },
        { label: "Team", href: "/supervisor/team", icon: "team" },
        { label: "Assignments", href: "/supervisor/assignments", icon: "assignments" },
        { label: "Reviews", href: "/supervisor/reviews", icon: "reviews" },
        { label: "Requests", href: "/supervisor/requests", icon: "requests" },
      ],
    },
    {
      label: "All areas · QC",
      items: [
        { label: "QC dashboard", href: "/qc", icon: "qc" },
        { label: "QC history", href: "/qc/history", icon: "history" },
      ],
    },
    {
      label: "All areas · Inventory",
      items: [
        { label: "Inventory dashboard", href: "/inventory", icon: "inventory" },
        { label: "Stock", href: "/inventory/stock", icon: "stock" },
        { label: "Requests", href: "/inventory/requests", icon: "requests" },
        { label: "Ledger", href: "/inventory/ledger", icon: "ledger" },
      ],
    },
    {
      label: "All areas · Department",
      items: [
        { label: "Department dashboard", href: "/department", icon: "department" },
        { label: "Lines & people", href: "/department/lines", icon: "lines" },
      ],
    },
    {
      label: "All areas · Plant",
      items: [
        { label: "Plant overview", href: "/plant", icon: "plant" },
        { label: "Reports", href: "/plant/reports", icon: "reports" },
      ],
    },
  ],
};

export type Action =
  | "orders.view"
  | "orders.create"
  | "orders.manage"
  | "orders.cancel"
  | "orders.complete"
  | "assignments.manage"
  | "work_logs.review"
  | "work_logs.submit"
  | "worker.tasks.complete"
  | "attendance.clock"
  | "qc.view"
  | "qc.inspect"
  | "inventory.view"
  | "inventory.receive"
  | "inventory.receive_finished"
  | "inventory.dispatch"
  | "material_requests.create"
  | "material_requests.decide"
  | "line_issues.create"
  | "line_issues.resolve"
  | "line_issues.escalate"
  | "department.view"
  | "plant.view"
  | "plant.reports"
  | "reports.export"
  | "users.manage"
  | "organization.manage"
  | "audit.view"
  | "account.change_password";

const ALL_ACTIONS: readonly Action[] = [
  "orders.view",
  "orders.create",
  "orders.manage",
  "orders.cancel",
  "orders.complete",
  "assignments.manage",
  "work_logs.review",
  "work_logs.submit",
  "worker.tasks.complete",
  "attendance.clock",
  "qc.view",
  "qc.inspect",
  "inventory.view",
  "inventory.receive",
  "inventory.receive_finished",
  "inventory.dispatch",
  "material_requests.create",
  "material_requests.decide",
  "line_issues.create",
  "line_issues.resolve",
  "line_issues.escalate",
  "department.view",
  "plant.view",
  "plant.reports",
  "reports.export",
  "users.manage",
  "organization.manage",
  "audit.view",
  "account.change_password",
];

const PERMISSIONS: Record<RoleKey, readonly Action[]> = {
  worker: [
    "work_logs.submit",
    "worker.tasks.complete",
    "attendance.clock",
    "account.change_password",
  ],
  supervisor: [
    "orders.view",
    "assignments.manage",
    "work_logs.review",
    "material_requests.create",
    "line_issues.create",
    "line_issues.resolve",
    "line_issues.escalate",
    "account.change_password",
  ],
  qc_inspector: ["qc.view", "qc.inspect", "account.change_password"],
  inventory_manager: [
    "inventory.view",
    "inventory.receive",
    "inventory.receive_finished",
    "inventory.dispatch",
    "material_requests.decide",
    "account.change_password",
  ],
  dept_head: [
    "orders.view",
    "orders.create",
    "orders.manage",
    "orders.cancel",
    "orders.complete",
    "line_issues.resolve",
    "department.view",
    "reports.export",
    "account.change_password",
  ],
  plant_manager: [
    "orders.view",
    "plant.view",
    "plant.reports",
    "reports.export",
    "account.change_password",
  ],
  admin: ALL_ACTIONS,
};

export function can(role: RoleKey, action: Action): boolean {
  return PERMISSIONS[role].includes(action);
}

export function getHomeRoute(role: RoleKey): string {
  return HOME_ROUTES[role];
}

export function getSidebarGroups(role: RoleKey): SidebarGroup[] {
  return SIDEBAR_BY_ROLE[role];
}

const APP_ROLES: readonly RoleKey[] = ROLE_KEYS;
const ORDER_ROLES: readonly RoleKey[] = [
  "admin",
  "dept_head",
  "supervisor",
  "plant_manager",
];
const SUPERVISOR_ROLES: readonly RoleKey[] = ["supervisor", "admin"];
const WORKER_ROLES: readonly RoleKey[] = ["worker", "admin"];
const QC_ROLES: readonly RoleKey[] = ["qc_inspector", "admin"];
const INVENTORY_ROLES: readonly RoleKey[] = ["inventory_manager", "admin"];
const DEPARTMENT_ROLES: readonly RoleKey[] = ["dept_head", "admin"];
const PLANT_ROLES: readonly RoleKey[] = ["plant_manager", "admin"];
const ADMIN_ROLES: readonly RoleKey[] = ["admin"];

interface RouteRule {
  match: (pathname: string) => boolean;
  roles: readonly RoleKey[];
}

function isWithin(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

const ROUTE_RULES: RouteRule[] = [
  { match: (p) => p === "/account", roles: APP_ROLES },
  { match: (p) => p === "/dashboard", roles: APP_ROLES },
  { match: (p) => p === "/dev/kit", roles: APP_ROLES },
  { match: (p) => p === "/forbidden", roles: APP_ROLES },
  {
    match: (p) => p === "/orders/new",
    roles: ["admin", "dept_head"],
  },
  { match: (p) => isWithin(p, "/orders"), roles: ORDER_ROLES },
  { match: (p) => isWithin(p, "/supervisor"), roles: SUPERVISOR_ROLES },
  { match: (p) => isWithin(p, "/worker"), roles: WORKER_ROLES },
  { match: (p) => isWithin(p, "/qc"), roles: QC_ROLES },
  { match: (p) => isWithin(p, "/inventory"), roles: INVENTORY_ROLES },
  { match: (p) => isWithin(p, "/department"), roles: DEPARTMENT_ROLES },
  { match: (p) => isWithin(p, "/plant"), roles: PLANT_ROLES },
  { match: (p) => isWithin(p, "/admin"), roles: ADMIN_ROLES },
];

export function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function isKnownRoute(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return ROUTE_RULES.some((rule) => rule.match(normalized));
}

export function canAccessRoute(role: RoleKey, pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  const rule = ROUTE_RULES.find((candidate) => candidate.match(normalized));
  if (!rule) return true;
  return rule.roles.includes(role);
}

export function isPublicRoute(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return normalized === "/" || normalized === "/login";
}
