/**
 * RBAC matrix test: verifies route x role authorization at the API level.
 *
 * Usage:
 *   BASE_URL=http://localhost:4000 DEMO_PASSWORD='...' npx tsx scripts/rbac-matrix.ts
 */

import { ApiClient, items } from "./lib/client";

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:4000").replace(/\/$/, "");
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "";

const ACCOUNTS = {
  worker: "worker.fab1@factoryos.pk",
  supervisor: "supervisor.fab@factoryos.pk",
  qc: "qc.inspector@factoryos.pk",
  inventory: "inventory.manager@factoryos.pk",
  deptHeadFab: "fabrication.head@factoryos.pk",
  deptHeadAsm: "assembly.head@factoryos.pk",
  plantManager: "plant.manager@factoryos.pk",
  admin: "ceo@factoryos.pk",
} as const;

type RoleKey = keyof typeof ACCOUNTS;
const ROLES = Object.keys(ACCOUNTS) as RoleKey[];

let failures = 0;
let checks = 0;

function ok(name: string, condition: boolean, detail = ""): void {
  checks += 1;
  if (condition) {
    console.log(`  PASS ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// expected: true = any 2xx, false = 403 (or 404 for out-of-scope rows)
const MATRIX: Array<{
  name: string;
  method: "GET";
  path: (ids: Ids) => string;
  allowed: RoleKey[];
}> = [
  { name: "departments", method: "GET", path: () => "/departments", allowed: ROLES },
  {
    name: "production-lines",
    method: "GET",
    path: (ids) => `/production-lines?department_id=${ids.fabDeptId}`,
    allowed: ROLES,
  },
  {
    name: "skus",
    method: "GET",
    path: (ids) => `/skus?department_id=${ids.fabDeptId}`,
    allowed: ROLES,
  },
  {
    name: "users",
    method: "GET",
    path: () => "/users?page_size=5",
    allowed: ["deptHeadFab", "deptHeadAsm", "supervisor", "plantManager", "admin"],
  },
  { name: "admin/summary", method: "GET", path: () => "/admin/summary", allowed: ["admin"] },
  { name: "audit-logs", method: "GET", path: () => "/audit-logs?page_size=5", allowed: ["admin"] },
  {
    name: "production-orders",
    method: "GET",
    path: () => "/production-orders?page_size=5",
    allowed: ["worker", "deptHeadFab", "deptHeadAsm", "supervisor", "plantManager", "admin"],
  },
  {
    name: "batch-preview",
    method: "GET",
    path: (ids) => `/production-orders/batch-preview?department_id=${ids.fabDeptId}`,
    allowed: ["deptHeadFab", "admin"],
  },
  {
    name: "line summary",
    method: "GET",
    path: (ids) => `/lines/${ids.fabLineId}/summary`,
    allowed: ["deptHeadFab", "supervisor", "plantManager", "admin"],
  },
  {
    name: "line team",
    method: "GET",
    path: (ids) => `/lines/${ids.fabLineId}/team`,
    allowed: ["deptHeadFab", "supervisor", "plantManager", "admin"],
  },
  {
    name: "assignments",
    method: "GET",
    path: () => "/assignments?page_size=5",
    allowed: ["deptHeadFab", "deptHeadAsm", "supervisor", "plantManager", "admin"],
  },
  {
    name: "work-logs",
    method: "GET",
    path: () => "/work-logs?page_size=5",
    allowed: ["qc", "deptHeadFab", "deptHeadAsm", "supervisor", "plantManager", "admin"],
  },
  { name: "worker/shift", method: "GET", path: () => "/worker/shift", allowed: ["worker"] },
  { name: "worker/tasks", method: "GET", path: () => "/worker/tasks", allowed: ["worker"] },
  { name: "worker/submissions", method: "GET", path: () => "/worker/submissions", allowed: ["worker"] },
  { name: "attendance/me", method: "GET", path: () => "/attendance/me", allowed: ["worker"] },
  {
    name: "qc/summary",
    method: "GET",
    path: () => "/qc/summary",
    allowed: ["qc", "plantManager", "admin"],
  },
  {
    name: "qc/queue",
    method: "GET",
    path: () => "/qc/queue",
    allowed: ["qc", "plantManager", "admin"],
  },
  {
    name: "qc/inspections",
    method: "GET",
    path: () => "/qc/inspections",
    allowed: [
      "qc",
      "deptHeadFab",
      "deptHeadAsm",
      "supervisor",
      "inventory",
      "plantManager",
      "admin",
    ],
  },
  {
    name: "qc/defect-trend",
    method: "GET",
    path: () => "/qc/defect-trend",
    allowed: ["qc", "deptHeadFab", "deptHeadAsm", "supervisor", "plantManager", "admin"],
  },
  {
    name: "qc/top-defects",
    method: "GET",
    path: () => "/qc/top-defects",
    allowed: ["qc", "deptHeadFab", "deptHeadAsm", "plantManager", "admin"],
  },
  {
    name: "inventory/summary",
    method: "GET",
    path: () => "/inventory/summary",
    allowed: ["inventory", "admin", "plantManager"],
  },
  {
    name: "inventory/items",
    method: "GET",
    path: () => "/inventory/items?page_size=5",
    allowed: ["supervisor", "inventory", "plantManager", "admin"],
  },
  {
    name: "inventory/receiving-queue",
    method: "GET",
    path: () => "/inventory/receiving-queue",
    allowed: ["inventory", "admin"],
  },
  {
    name: "stock-movements",
    method: "GET",
    path: () => "/stock-movements?page_size=5",
    allowed: ["inventory", "plantManager", "admin"],
  },
  {
    name: "dispatch-logs",
    method: "GET",
    path: () => "/dispatch-logs?page_size=5",
    allowed: ["inventory", "plantManager", "admin"],
  },
  {
    name: "material-requests",
    method: "GET",
    path: () => "/material-requests?page_size=5",
    allowed: ["supervisor", "inventory", "deptHeadFab", "deptHeadAsm", "plantManager", "admin"],
  },
  {
    name: "line-issues",
    method: "GET",
    path: () => "/line-issues?page_size=5",
    allowed: ["supervisor", "deptHeadFab", "deptHeadAsm", "plantManager", "admin"],
  },
  {
    name: "dept overview (own)",
    method: "GET",
    path: (ids) => `/departments/${ids.fabDeptId}/overview`,
    allowed: ["deptHeadFab", "admin"],
  },
  {
    name: "dept people (own)",
    method: "GET",
    path: (ids) => `/departments/${ids.fabDeptId}/people`,
    allowed: ["deptHeadFab", "admin"],
  },
  {
    name: "analytics/factory-overview",
    method: "GET",
    path: () => "/analytics/factory-overview",
    allowed: ["plantManager", "admin"],
  },
  {
    name: "analytics/target-vs-actual",
    method: "GET",
    path: () => "/analytics/target-vs-actual",
    allowed: ["plantManager", "admin"],
  },
  {
    name: "analytics/defect-trend",
    method: "GET",
    path: () => "/analytics/defect-trend",
    allowed: ["plantManager", "admin"],
  },
  {
    name: "analytics/material-usage",
    method: "GET",
    path: () => "/analytics/material-usage",
    allowed: ["deptHeadFab", "deptHeadAsm", "plantManager", "admin"],
  },
  {
    name: "reports/factory",
    method: "GET",
    path: () => "/reports/factory?period=daily",
    allowed: ["plantManager", "admin"],
  },
];

interface Ids {
  fabDeptId: string;
  asmDeptId: string;
  fabLineId: string;
  fabSkuId: string;
}

async function main(): Promise<void> {
  if (!DEMO_PASSWORD) {
    console.error("DEMO_PASSWORD env var is required.");
    process.exit(2);
  }
  console.log(`RBAC matrix test against ${BASE_URL}\n`);

  // Resolve seed IDs as admin.
  const admin = new ApiClient(BASE_URL);
  const adminLogin = await admin.login(ACCOUNTS.admin, DEMO_PASSWORD);
  if (adminLogin.status !== 200) {
    console.error("Admin login failed:", adminLogin.status);
    process.exit(2);
  }
  const departments = items((await admin.get("/departments")).body);
  const fabDept = departments.find((d) => d.code === "FAB") ?? departments[0];
  const asmDept = departments.find((d) => d.code === "ASM") ?? departments[1];
  const lines = items(
    (await admin.get(`/production-lines?department_id=${fabDept.id}`)).body,
  );
  const skus = items((await admin.get(`/skus?department_id=${fabDept.id}`)).body);
  const ids: Ids = {
    fabDeptId: fabDept.id as string,
    asmDeptId: asmDept.id as string,
    fabLineId: lines[0].id as string,
    fabSkuId: skus[0].id as string,
  };

  const clients = new Map<RoleKey, ApiClient>();
  for (const role of ROLES) {
    const client = new ApiClient(BASE_URL);
    const res = await client.login(ACCOUNTS[role], DEMO_PASSWORD);
    if (res.status !== 200) {
      console.error(`Login failed for ${role}: ${res.status}`);
      process.exit(2);
    }
    clients.set(role, client);
  }

  for (const entry of MATRIX) {
    for (const role of ROLES) {
      const client = clients.get(role)!;
      const res = await client.get(entry.path(ids));
      const expectedAllowed = entry.allowed.includes(role);
      const passed = expectedAllowed
        ? res.status >= 200 && res.status < 300
        : res.status === 403 || res.status === 404;
      ok(`${entry.name} as ${role} -> ${expectedAllowed ? "2xx" : "403/404"}`,
        passed, `status=${res.status}`);
    }
  }

  // Department scoping: dept_head(fab) must not read assembly department.
  console.log("\nScoping");
  {
    const res = await clients.get("deptHeadFab")!.get(`/departments/${ids.asmDeptId}/overview`);
    ok("deptHead(fab) -> asm overview denied", res.status === 403 || res.status === 404,
      `status=${res.status}`);
  }
  {
    const res = await clients.get("deptHeadAsm")!.get(`/departments/${ids.fabDeptId}/people`);
    ok("deptHead(asm) -> fab people denied", res.status === 403 || res.status === 404,
      `status=${res.status}`);
  }
  {
    const res = await clients.get("supervisor")!.get(
      `/lines/${ids.fabLineId}/team?date=${new Date().toISOString().slice(0, 10)}`,
    );
    ok("supervisor own line team 200", res.status === 200, `status=${res.status}`);
  }

  console.log(`\n${checks - failures}/${checks} checks passed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error("RBAC matrix test crashed:", error);
  process.exit(2);
});
