/**
 * FactoryOS backend smoke test.
 *
 * Usage:
 *   BASE_URL=http://localhost:4000 DEMO_PASSWORD='...' npx tsx scripts/smoke.ts
 *
 * Requires the backend running against a seeded database. Exercises auth,
 * the full production lifecycle, RBAC denials, and error envelopes.
 */

import { ApiClient as Client, items as clientItems, errorCode as clientErrorCode } from "./lib/client";

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:4000").replace(/\/$/, "");
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "";

const ACCOUNTS = {
  admin: "ceo@factoryos.pk",
  plantManager: "plant.manager@factoryos.pk",
  deptHeadFab: "fabrication.head@factoryos.pk",
  deptHeadAsm: "assembly.head@factoryos.pk",
  supervisorFab: "supervisor.fab@factoryos.pk",
  qc: "qc.inspector@factoryos.pk",
  inventory: "inventory.manager@factoryos.pk",
  workerFab1: "worker.fab1@factoryos.pk",
  workerFab2: "worker.fab2@factoryos.pk",
} as const;

type Json = Record<string, unknown>;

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

function errorCode(body: Json | null): string {
  return clientErrorCode(body);
}

async function main(): Promise<void> {
  if (!DEMO_PASSWORD) {
    console.error("DEMO_PASSWORD env var is required.");
    process.exit(2);
  }
  console.log(`Smoke test against ${BASE_URL}\n`);

  // ---- Health -------------------------------------------------------------
  console.log("Health");
  {
    const res = await fetch(`${BASE_URL}/health`);
    const body = (await res.json()) as Json;
    ok("GET /health returns ok", res.status === 200 && body.status === "ok");
  }

  // ---- Login all roles ----------------------------------------------------
  console.log("\nAuth: login each role");
  const sessions = new Map<string, Client>();
  for (const [key, email] of Object.entries(ACCOUNTS)) {
    const client = new Client(BASE_URL);
    const res = await client.login(email, DEMO_PASSWORD);
    ok(`login ${key}`, res.status === 200, `status=${res.status}`);
    sessions.set(key, client);
  }

  // ---- Wrong password generic --------------------------------------------
  console.log("\nAuth: failure cases");
  {
    const client = new Client(BASE_URL);
    const res = await client.login(ACCOUNTS.workerFab1, "wrong-password-1");
    ok(
      "wrong password -> 401 generic",
      res.status === 401 && errorCode(res.body) === "INVALID_CREDENTIALS",
      `status=${res.status} code=${errorCode(res.body)}`,
    );
  }
  {
    const client = new Client(BASE_URL);
    let lastStatus = 0;
    for (let i = 0; i < 6; i += 1) {
      await client.refreshCsrf();
      const res = await client.post("/auth/login", {
        email: "smoke-no-such-user@factoryos.pk",
        password: "wrong-password-1",
      });
      lastStatus = res.status;
    }
    ok("6th failed login -> 429", lastStatus === 429, `status=${lastStatus}`);
  }
  {
    const client = new Client(BASE_URL);
    await client.login(ACCOUNTS.workerFab1, DEMO_PASSWORD);
    const res = await client.post("/work-logs", { probe: true }, { csrf: false });
    ok("missing CSRF -> 403 CSRF_INVALID", res.status === 403 && errorCode(res.body) === "CSRF_INVALID");
  }

  // ---- Reference data -----------------------------------------------------
  console.log("\nReference data");
  const admin = sessions.get("admin")!;
  const deptHead = sessions.get("deptHeadFab")!;
  const supervisor = sessions.get("supervisorFab")!;
  const worker = sessions.get("workerFab2")!;
  const qc = sessions.get("qc")!;
  const inventory = sessions.get("inventory")!;
  const plantManager = sessions.get("plantManager")!;

  const departmentsRes = await admin.get("/departments");
  const departments = clientItems(departmentsRes.body);
  ok("GET /departments", departmentsRes.status === 200 && departments.length >= 3);
  const fabDept = departments.find((d) => d.code === "FAB") ?? departments[0];
  const asmDept = departments.find((d) => d.code === "ASM") ?? departments[1];

  const linesRes = await admin.get(`/production-lines?department_id=${fabDept.id}`);
  const fabLine = clientItems(linesRes.body)[0];
  ok("GET /production-lines scoped", linesRes.status === 200 && !!fabLine);

  const skusRes = await admin.get(`/skus?department_id=${fabDept.id}`);
  const fabSku = clientItems(skusRes.body)[0];
  ok("GET /skus", skusRes.status === 200 && !!fabSku);

  const supervisorsRes = await admin.get(
    `/users?role=supervisor&department_id=${fabDept.id}&page_size=5`,
  );
  const fabSupervisor = clientItems(supervisorsRes.body)[0];
  ok("GET /users supervisor lookup", supervisorsRes.status === 200 && !!fabSupervisor);

  // ---- Lifecycle ----------------------------------------------------------
  console.log("\nLifecycle: order -> assign -> submit -> approve -> QC -> receive");
  const createRes = await deptHead.post("/production-orders", {
    department_id: fabDept.id,
    sku_id: fabSku.id,
    line_id: fabLine.id,
    supervisor_id: fabSupervisor.id,
    target_quantity: 20,
    due_date: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
  });
  ok("dept_head creates order", createRes.status === 201 || createRes.status === 200,
    `status=${createRes.status} ${JSON.stringify(createRes.body?.error ?? "")}`);
  const order = createRes.body as Json;
  const orderId = order.id as string;
  const batchCode = order.batch_code as string;

  const workersRes = await supervisor.get(
    `/lines/${fabLine.id}/team?date=${new Date().toISOString().slice(0, 10)}`,
  );
  const team = (workersRes.body?.items ?? []) as Json[];
  const assignWorker = team.find((u) => u.role === "worker") ?? null;
  ok("supervisor sees line team", workersRes.status === 200 && team.length > 0);

  let workLogId: string | null = null;
  let inspectionId: string | null = null;
  if (assignWorker) {
    const assignRes = await supervisor.post("/assignments", {
      production_order_id: orderId,
      worker_id: assignWorker.user_id ?? assignWorker.id,
      unit_target: 20,
    });
    ok("supervisor assigns worker", assignRes.status === 201 || assignRes.status === 200,
      `status=${assignRes.status}`);
    const detailAfterAssign = await supervisor.get(`/production-orders/${orderId}`);
    ok(
      "order auto in_progress",
      (detailAfterAssign.body as Json | null)?.status === "in_progress",
    );

    const workerId = (assignWorker.user_id ?? assignWorker.id) as string;
    const submitRes = await worker.post("/work-logs", {
      production_order_id: orderId,
      sku_id: fabSku.id,
      batch_code: batchCode,
      units_completed: 10,
      hours_worked: 2,
    });
    ok("worker submits output", submitRes.status === 201 || submitRes.status === 200,
      `status=${submitRes.status} ${JSON.stringify(submitRes.body?.error ?? "")}`);
    workLogId = (submitRes.body as Json | null)?.id as string;

    // Wrong-unit QC attempt first (expect 422/409).
    if (workLogId) {
      const approveRes = await supervisor.post(`/work-logs/${workLogId}/approve`);
      ok("supervisor approves work log", approveRes.status === 200 || approveRes.status === 204,
        `status=${approveRes.status}`);

      const badQc = await qc.post("/qc/inspections", {
        work_log_id: workLogId,
        passed_units: 9,
        defective_units: 0,
        result: "passed",
        confirm: true,
      });
      ok("QC unit mismatch -> 422/409", badQc.status === 422 || badQc.status === 409,
        `status=${badQc.status}`);

      const qcRes = await qc.post("/qc/inspections", {
        work_log_id: workLogId,
        passed_units: 8,
        defective_units: 2,
        defect_reason: "dimensional",
        defect_notes: "Frame width out of tolerance on two units.",
        result: "passed",
        confirm: true,
      });
      ok("QC inspects batch", qcRes.status === 201 || qcRes.status === 200,
        `status=${qcRes.status} ${JSON.stringify(qcRes.body?.error ?? "")}`);
      inspectionId = (qcRes.body as Json | null)?.id as string;
    }
  }

  // Material request lifecycle (supervisor -> inventory).
  const itemsRes = await inventory.get("/inventory/items?item_type=raw_material&page_size=5");
  const rawItem = clientItems(itemsRes.body)[0];
  if (rawItem && orderId) {
    const mrRes = await supervisor.post("/material-requests", {
      production_order_id: orderId,
      inventory_item_id: rawItem.id,
      quantity_requested: 5,
      notes: "Smoke test material request",
    });
    ok("supervisor creates material request", mrRes.status === 201 || mrRes.status === 200,
      `status=${mrRes.status}`);
    const mrId = (mrRes.body as Json | null)?.id as string;
    if (mrId) {
      const approveMr = await inventory.post(`/material-requests/${mrId}/approve`);
      ok("inventory approves material request", approveMr.status === 200,
        `status=${approveMr.status}`);
      const issueMr = await inventory.post(`/material-requests/${mrId}/issue`, {
        quantity_issued: 5,
      });
      ok("inventory issues material request", issueMr.status === 200,
        `status=${issueMr.status} ${JSON.stringify(issueMr.body?.error ?? "")}`);
    }
  }

  if (inspectionId) {
    const receiveRes = await inventory.post("/inventory/receiving", {
      qc_inspection_id: inspectionId,
    });
    ok("inventory receives QC-passed goods", receiveRes.status === 200 || receiveRes.status === 201,
      `status=${receiveRes.status} ${JSON.stringify(receiveRes.body?.error ?? "")}`);
  }

  // ---- RBAC denials -------------------------------------------------------
  console.log("\nRBAC denials");
  {
    const res = await worker.get("/admin/summary");
    ok("worker -> /admin/summary 403", res.status === 403, `status=${res.status}`);
  }
  {
    const res = await plantManager.post("/dispatch-logs", {
      inventory_item_id: "00000000-0000-4000-8000-000000000000",
      quantity: 1,
      destination: "Smoke test",
    });
    ok("plant_manager inventory mutation -> 403", res.status === 403, `status=${res.status}`);
  }
  {
    const res = await deptHead.get(`/departments/${asmDept.id}/overview`);
    ok("dept_head other department -> 403/404", res.status === 403 || res.status === 404,
      `status=${res.status}`);
  }
  {
    const res = await worker.get("/analytics/factory-overview");
    ok("worker -> analytics 403", res.status === 403, `status=${res.status}`);
  }
  {
    const res = await plantManager.get("/analytics/factory-overview");
    ok("plant_manager analytics 200", res.status === 200, `status=${res.status}`);
  }
  {
    const res = await deptHead.get(`/departments/${fabDept.id}/people`);
    ok("dept_head people 200", res.status === 200, `status=${res.status}`);
  }

  // ---- Session invalidation ----------------------------------------------
  console.log("\nSession invalidation");
  {
    const other = new Client(BASE_URL);
    await other.login(ACCOUNTS.workerFab2, DEMO_PASSWORD);
    const changePost = await worker.post("/auth/change-password", {
      current_password: DEMO_PASSWORD,
      new_password: "Smoke#Temp123",
      confirm_password: "Smoke#Temp123",
    });
    ok("password change succeeds", changePost.status === 200 || changePost.status === 204,
      `status=${changePost.status}`);
    const otherSession = await other.get("/auth/session");
    ok("other session invalidated -> 401", otherSession.status === 401,
      `status=${otherSession.status}`);
    // Password change rotates the session and its CSRF token; refresh before restoring.
    await worker.refreshCsrf();
    const restore = await worker.post("/auth/change-password", {
      current_password: "Smoke#Temp123",
      new_password: DEMO_PASSWORD,
      confirm_password: DEMO_PASSWORD,
    });
    ok("password restored", restore.status === 200 || restore.status === 204,
      `status=${restore.status}`);
    await worker.refreshCsrf();
  }

  // ---- Deactivated user ----------------------------------------------------
  console.log("\nDeactivation");
  {
    const tempEmail = `smoke.temp.${Date.now()}@factoryos.pk`;
    const createUser = await admin.post("/users", {
      full_name: "Smoke Temp User",
      email: tempEmail,
      role: "worker",
      department_id: fabDept.id,
      line_id: fabLine.id,
      shift: "morning",
    });
    ok("admin creates temp user", createUser.status === 201 || createUser.status === 200,
      `status=${createUser.status} ${JSON.stringify(createUser.body?.error ?? "")}`);
    const tempBody = createUser.body as Json | null;
    const tempUserId = (tempBody?.user as Json | null)?.id as string;
    const tempPassword = tempBody?.temporary_password as string;
    if (tempUserId && tempPassword) {
      const tempClient = new Client(BASE_URL);
      const tempLogin = await tempClient.login(tempEmail, tempPassword);
      ok("temp user can log in", tempLogin.status === 200, `status=${tempLogin.status}`);
      const deactivate = await admin.post(`/users/${tempUserId}/deactivate`, {
        reason: "Smoke test deactivation",
      });
      ok("admin deactivates user", deactivate.status === 200, `status=${deactivate.status}`);
      const afterDeactivate = await tempClient.get("/auth/session");
      ok("deactivated session -> 401", afterDeactivate.status === 401,
        `status=${afterDeactivate.status}`);
    }
  }

  console.log(`\n${checks - failures}/${checks} checks passed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error("Smoke test crashed:", error);
  process.exit(2);
});
