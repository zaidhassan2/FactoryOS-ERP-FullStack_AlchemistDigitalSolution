export interface NavItem {
  label: string;
  href: string;
}

export interface RoleLevel {
  level: number;
  title: string;
  description: string;
  permissions: string[];
}

export interface WorkflowStep {
  step: number;
  title: string;
  description: string;
}

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  icon: "shield" | "activity" | "check-circle" | "boxes" | "file-text" | "history";
}

export const NAV_ITEMS: NavItem[] = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Roles", href: "#roles" },
  { label: "Features", href: "#features" },
];

export const ROLE_HIERARCHY: RoleLevel[] = [
  {
    level: 1,
    title: "Worker",
    description: "Assigned station and shift tasks.",
    permissions: [
      "View assigned work orders and instructions",
      "Log hours worked and units completed",
      "Mark assigned tasks done",
    ],
  },
  {
    level: 2,
    title: "Line Supervisor",
    description: "Single production line.",
    permissions: [
      "Assign tasks to workers and request raw materials",
      "Approve logged hours and output counts",
      "Reject entries with a clear reason",
    ],
  },
  {
    level: 3,
    title: "QC Inspector",
    description: "In-line and final quality checks.",
    permissions: [
      "Inspect completed production lots",
      "Record passed, rework, and rejected units",
      "Log a reason for every defect",
    ],
  },
  {
    level: 4,
    title: "Inventory Manager",
    description: "Raw materials and finished goods.",
    permissions: [
      "Issue raw materials against approved orders",
      "Receive QC-passed units into finished goods",
      "Track low-stock alerts and dispatch logs",
    ],
  },
  {
    level: 5,
    title: "Department Head",
    description: "Department orders and line output.",
    permissions: [
      "Create production orders with product and target quantity",
      "Review hours, output, and quality across lines",
      "Export department CSV or PDF reports",
    ],
  },
  {
    level: 6,
    title: "Plant Manager",
    description: "Facility operations overview.",
    permissions: [
      "Monitor all departments in Today's Factory Overview",
      "Review production totals, defects, and stock levels",
      "Export daily, weekly, and monthly plant reports",
    ],
  },
  {
    level: 7,
    title: "Admin / CEO",
    description: "Accounts, access, and full oversight.",
    permissions: [
      "Create user accounts and assign roles",
      "View Today's Factory Overview across the plant",
      "Inspect the full audit log of record changes",
    ],
  },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    step: 1,
    title: "Order created",
    description:
      "An admin or department head creates a production order with a product and a target quantity.",
  },
  {
    step: 2,
    title: "Tasks and materials",
    description:
      "The line supervisor assigns tasks to workers and requests raw materials.",
  },
  {
    step: 3,
    title: "Work logged",
    description:
      "Workers log hours and units completed, then mark the task done.",
  },
  {
    step: 4,
    title: "Supervisor review",
    description:
      "The supervisor approves the hours and count, or rejects them with a reason.",
  },
  {
    step: 5,
    title: "Quality check",
    description:
      "The QC inspector records passed and defective units.",
  },
  {
    step: 6,
    title: "Stock received",
    description:
      "The inventory manager receives passed units into finished goods.",
  },
  {
    step: 7,
    title: "Overview updated",
    description:
      "The plant manager and CEO see the new totals in Today's Factory Overview.",
  },
];

export const FEATURE_ITEMS: FeatureItem[] = [
  {
    id: "rbac",
    title: "Role-based access",
    description:
      "Every request is checked on the server. Unauthorized calls return 403.",
    icon: "shield",
  },
  {
    id: "tracking",
    title: "Production tracking",
    description:
      "Orders, tasks, hours and output in one place, by line and department.",
    icon: "activity",
  },
  {
    id: "qc",
    title: "Quality control",
    description:
      "Passed, rework and rejected units, with a reason for every defect.",
    icon: "check-circle",
  },
  {
    id: "inventory",
    title: "Inventory",
    description:
      "Raw materials, finished goods, low-stock alerts and dispatch logs.",
    icon: "boxes",
  },
  {
    id: "reports",
    title: "Reports",
    description:
      "Daily, weekly and monthly reports, exportable as CSV or PDF.",
    icon: "file-text",
  },
  {
    id: "audit",
    title: "Audit log",
    description:
      "Who created, approved, rejected, edited or deleted a record, and when.",
    icon: "history",
  },
];
