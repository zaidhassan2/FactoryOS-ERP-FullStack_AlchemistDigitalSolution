import type { BackendResponse } from "./database-types";
import type { FeatureRequestContext } from "./features";
import {
  departmentDailySeries,
  fail,
  getLatestInspections,
  ok,
  queryValue,
  toInventoryItemWithRelations,
  validationFail,
} from "./features";
import { attendanceStatusFor, isAttendedStatus } from "./attendance";
import { addDaysDateOnly, isValidDateOnly, todayDateOnly } from "../lib/dates";
import type {
  AnalyticsDefectTrendResponse,
  AnalyticsFactoryOverviewResponse,
  AnalyticsTargetVsActualResponse,
  FactoryReportResponse,
} from "../types/analytics";
import type { AppDatabase } from "./database-types";
import type { Department, QcInspection } from "../types/domain";

const ANALYTICS_ROLES = ["plant_manager", "admin"] as const;

function eachDateOnly(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to && dates.length < 400) {
    dates.push(cursor);
    cursor = addDaysDateOnly(cursor, 1);
  }
  return dates;
}

function weekStart(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  const day = probe.getUTCDay(); // 0 = Sunday
  const offset = (day + 6) % 7; // days since Monday
  probe.setUTCDate(probe.getUTCDate() - offset);
  return probe.toISOString().slice(0, 10);
}

function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

function periodBounds(period: string, anchor: string): { from: string; to: string } {
  if (period === "weekly") {
    const start = weekStart(anchor);
    return { from: start, to: addDaysDateOnly(start, 6) };
  }
  if (period === "monthly") {
    const start = monthStart(anchor);
    const [y, m] = start.split("-").map(Number);
    const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    return { from: start, to: end };
  }
  return { from: anchor, to: anchor };
}

function latestInspectionsInRange(
  db: AppDatabase,
  from: string,
  to: string,
  departmentId?: string,
  lineId?: string,
): QcInspection[] {
  return getLatestInspections(db).filter((inspection) => {
    const day = inspection.inspected_at.slice(0, 10);
    if (day < from || day > to) return false;
    if (departmentId || lineId) {
      const order = db.production_orders.find((o) => o.id === inspection.production_order_id);
      if (!order) return false;
      if (departmentId && order.department_id !== departmentId) return false;
      if (lineId && order.line_id !== lineId) return false;
    }
    return true;
  });
}

function qualityStats(inspections: QcInspection[]) {
  const inspectedUnits = inspections.reduce((sum, i) => sum + i.submitted_units, 0);
  const defectiveUnits = inspections.reduce((sum, i) => sum + i.defective_units, 0);
  const passedUnits = inspections.reduce((sum, i) => sum + i.passed_units, 0);
  return {
    inspected_units: inspectedUnits,
    defective_units: defectiveUnits,
    passed_units: passedUnits,
    pass_rate: inspectedUnits > 0 ? passedUnits / inspectedUnits : null,
    defect_rate: inspectedUnits > 0 ? defectiveUnits / inspectedUnits : null,
  };
}

function defectReasons(inspections: QcInspection[], limit?: number) {
  const counts = new Map<string, { defective_units: number; inspection_count: number }>();
  for (const inspection of inspections) {
    if (inspection.defective_units <= 0 || !inspection.defect_reason) continue;
    const entry = counts.get(inspection.defect_reason) ?? {
      defective_units: 0,
      inspection_count: 0,
    };
    entry.defective_units += inspection.defective_units;
    entry.inspection_count += 1;
    counts.set(inspection.defect_reason, entry);
  }
  const items = Array.from(counts.entries())
    .map(([defect_reason, data]) => ({ defect_reason, ...data }))
    .sort((a, b) => b.defective_units - a.defective_units);
  return limit ? items.slice(0, limit) : items;
}

function departmentPerformanceForDate(
  db: AppDatabase,
  department: Department,
  date: string,
  lineId?: string,
) {
  const series = departmentDailySeries(db, department.id, lineId, date, date);
  const target = series[0]?.target ?? 0;
  const actual = series[0]?.actual ?? 0;
  const inspections = latestInspectionsInRange(db, date, date, department.id, lineId);
  const quality = qualityStats(inspections);
  const openIssues = db.line_issues.filter((issue) => {
    if (issue.status !== "open") return false;
    const line = db.production_lines.find((l) => l.id === issue.line_id);
    return line?.department_id === department.id;
  }).length;
  return {
    id: department.id,
    name: department.name,
    target,
    actual,
    efficiency_percent: target > 0 ? actual / target : null,
    pass_rate: quality.pass_rate,
    open_issues: openIssues,
  };
}

function workforceStats(db: AppDatabase, date: string) {
  const workers = db.users.filter((u) => u.role === "worker" && u.is_active);
  const present = workers.filter((u) =>
    isAttendedStatus(attendanceStatusFor(db, u.id, date)),
  ).length;
  const supervisors = db.users.filter((u) => u.role === "supervisor" && u.is_active);
  const supervisorsOnShift = supervisors.filter((u) =>
    isAttendedStatus(attendanceStatusFor(db, u.id, date)),
  ).length;
  return {
    workers_present: present,
    workers_total: workers.length,
    supervisors_on_shift: supervisorsOnShift,
  };
}

function inventoryStats(db: AppDatabase) {
  const lowStockItems = db.inventory_items.filter(
    (item) => item.quantity_on_hand <= item.reorder_level,
  );
  const finishedGoodsUnits = db.inventory_items
    .filter((item) => item.item_type === "finished_good")
    .reduce((sum, item) => sum + item.quantity_on_hand, 0);
  const pendingMaterialRequests = db.material_requests.filter(
    (request) => request.status === "requested",
  ).length;
  return {
    low_stock_count: lowStockItems.length,
    finished_goods_units: finishedGoodsUnits,
    pending_material_requests: pendingMaterialRequests,
  };
}

function orderCounts(db: AppDatabase, date: string) {
  const orders = db.production_orders;
  return {
    pending: orders.filter((o) => o.status === "pending").length,
    in_progress: orders.filter((o) => o.status === "in_progress").length,
    completed: orders.filter((o) => o.status === "completed").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
    due_today: orders.filter(
      (o) => o.due_date === date && (o.status === "pending" || o.status === "in_progress"),
    ).length,
    overdue: orders.filter(
      (o) => o.due_date < date && (o.status === "pending" || o.status === "in_progress"),
    ).length,
  };
}

function buildAlerts(db: AppDatabase, date: string): AnalyticsFactoryOverviewResponse["alerts"] {
  const alerts: AnalyticsFactoryOverviewResponse["alerts"] = [];
  const overdue = db.production_orders.filter(
    (o) => o.due_date < date && (o.status === "pending" || o.status === "in_progress"),
  );
  if (overdue.length > 0) {
    alerts.push({
      kind: "overdue_orders",
      severity: "high",
      count: overdue.length,
      message: `${overdue.length} order${overdue.length === 1 ? "" : "s"} past due date`,
      link: "/orders",
    });
  }
  const lowStock = db.inventory_items.filter((item) => item.quantity_on_hand <= item.reorder_level);
  if (lowStock.length > 0) {
    alerts.push({
      kind: "low_stock",
      severity: "medium",
      count: lowStock.length,
      message: `${lowStock.length} item${lowStock.length === 1 ? "" : "s"} at or below reorder level`,
      link: "/plant",
    });
  }
  const criticalIssues = db.line_issues.filter(
    (issue) =>
      issue.status === "open" && (issue.severity === "high" || issue.severity === "critical"),
  );
  if (criticalIssues.length > 0) {
    alerts.push({
      kind: "critical_line_issues",
      severity: "critical",
      count: criticalIssues.length,
      message: `${criticalIssues.length} open high/critical line issue${criticalIssues.length === 1 ? "" : "s"}`,
      link: "/plant",
    });
  }
  const reworkBacklog = getLatestInspections(db).filter(
    (inspection) => inspection.result === "hold_for_rework",
  );
  if (reworkBacklog.length > 0) {
    alerts.push({
      kind: "qc_rework_backlog",
      severity: "medium",
      count: reworkBacklog.length,
      message: `${reworkBacklog.length} batch${reworkBacklog.length === 1 ? "" : "es"} awaiting re-inspection`,
      link: "/plant",
    });
  }
  return alerts;
}

function consistencyCheck(db: AppDatabase, date: string): void {
  if (process.env.NODE_ENV !== "development") return;
  const departments = db.departments;
  const deptActual = departments.reduce(
    (sum, dept) => sum + departmentPerformanceForDate(db, dept, date).actual,
    0,
  );
  const allSeries = departments.flatMap((dept) =>
    departmentDailySeries(db, dept.id, undefined, date, date),
  );
  const factoryActual = allSeries.reduce((sum, point) => sum + point.actual, 0);
  const factoryTarget = allSeries.reduce((sum, point) => sum + point.target, 0);
  const deptTarget = departments.reduce(
    (sum, dept) => sum + departmentPerformanceForDate(db, dept, date).target,
    0,
  );
  if (deptActual !== factoryActual || deptTarget !== factoryTarget) {
    throw new Error(
      `Factory analytics inconsistency: departments actual=${deptActual} factory=${factoryActual} target dept=${deptTarget} factory=${factoryTarget}`,
    );
  }
}

export function handleAnalyticsFactoryOverview(context: FeatureRequestContext): BackendResponse {
  const { request, db, user } = context;
  if (!ANALYTICS_ROLES.includes(user.role as (typeof ANALYTICS_ROLES)[number])) {
    return fail(403, "FORBIDDEN", "You do not have access to factory analytics.");
  }
  const date = queryValue(request, "date") ?? todayDateOnly();
  if (!isValidDateOnly(date)) {
    return validationFail({ date: "Choose a valid date." });
  }
  consistencyCheck(db, date);

  const departments = db.departments.map((dept) => departmentPerformanceForDate(db, dept, date));

  const allSeries = db.departments.flatMap((dept) =>
    departmentDailySeries(db, dept.id, undefined, date, date),
  );
  const target = allSeries.reduce((sum, p) => sum + p.target, 0);
  const actual = allSeries.reduce((sum, p) => sum + p.actual, 0);

  const inspections = latestInspectionsInRange(db, date, date);
  const quality = qualityStats(inspections);

  const response: AnalyticsFactoryOverviewResponse = {
    date,
    orders: orderCounts(db, date),
    production: {
      target,
      actual,
      efficiency_percent: target > 0 ? actual / target : null,
    },
    quality: {
      pass_rate: quality.pass_rate,
      defect_rate: quality.defect_rate,
      inspected_units: quality.inspected_units,
      defective_units: quality.defective_units,
    },
    workforce: workforceStats(db, date),
    inventory: inventoryStats(db),
    departments,
    alerts: buildAlerts(db, date),
  };
  return ok(response);
}

export function handleAnalyticsTargetVsActual(context: FeatureRequestContext): BackendResponse {
  const { request, db, user } = context;
  if (!ANALYTICS_ROLES.includes(user.role as (typeof ANALYTICS_ROLES)[number])) {
    return fail(403, "FORBIDDEN", "You do not have access to factory analytics.");
  }
  const today = todayDateOnly();
  const dateFrom = queryValue(request, "date_from") ?? addDaysDateOnly(today, -6);
  const dateTo = queryValue(request, "date_to") ?? today;
  const departmentId = queryValue(request, "department_id");
  if (!isValidDateOnly(dateFrom) || !isValidDateOnly(dateTo) || dateFrom > dateTo) {
    return validationFail({ date_from: "Choose a valid date range." });
  }
  const departments = departmentId
    ? db.departments.filter((d) => d.id === departmentId)
    : db.departments;
  if (departments.length === 0) {
    return fail(404, "NOT_FOUND", "Department not found.");
  }
  const series = departments.flatMap((dept) =>
    departmentDailySeries(db, dept.id, undefined, dateFrom, dateTo),
  );
  const byDate = new Map<string, { target: number; actual: number }>();
  for (const point of series) {
    const entry = byDate.get(point.date) ?? { target: 0, actual: 0 };
    entry.target += point.target;
    entry.actual += point.actual;
    byDate.set(point.date, entry);
  }
  const items = eachDateOnly(dateFrom, dateTo).map((date) => ({
    date,
    target: byDate.get(date)?.target ?? 0,
    actual: byDate.get(date)?.actual ?? 0,
  }));
  const response: AnalyticsTargetVsActualResponse = { items };
  return ok(response);
}

export function handleAnalyticsDefectTrend(context: FeatureRequestContext): BackendResponse {
  const { request, db, user } = context;
  if (!ANALYTICS_ROLES.includes(user.role as (typeof ANALYTICS_ROLES)[number])) {
    return fail(403, "FORBIDDEN", "You do not have access to factory analytics.");
  }
  const today = todayDateOnly();
  const dateFrom = queryValue(request, "date_from") ?? addDaysDateOnly(today, -29);
  const dateTo = queryValue(request, "date_to") ?? today;
  const departmentId = queryValue(request, "department_id");
  if (!isValidDateOnly(dateFrom) || !isValidDateOnly(dateTo) || dateFrom > dateTo) {
    return validationFail({ date_from: "Choose a valid date range." });
  }
  const inspections = latestInspectionsInRange(db, dateFrom, dateTo, departmentId);
  const byDate = new Map<string, { defective_units: number; inspected_units: number }>();
  for (const inspection of inspections) {
    const day = inspection.inspected_at.slice(0, 10);
    const entry = byDate.get(day) ?? { defective_units: 0, inspected_units: 0 };
    entry.defective_units += inspection.defective_units;
    entry.inspected_units += inspection.submitted_units;
    byDate.set(day, entry);
  }
  const items = eachDateOnly(dateFrom, dateTo).map((date) => {
    const entry = byDate.get(date) ?? { defective_units: 0, inspected_units: 0 };
    return {
      date,
      defective_units: entry.defective_units,
      inspected_units: entry.inspected_units,
      defect_rate: entry.inspected_units > 0 ? entry.defective_units / entry.inspected_units : null,
    };
  });
  const response: AnalyticsDefectTrendResponse = {
    items,
    top_defects: defectReasons(inspections, 5),
  };
  return ok(response);
}

export function handleReportsFactory(context: FeatureRequestContext): BackendResponse {
  const { request, db, user } = context;
  if (!ANALYTICS_ROLES.includes(user.role as (typeof ANALYTICS_ROLES)[number])) {
    return fail(403, "FORBIDDEN", "You do not have access to factory reports.");
  }
  const periodParam = queryValue(request, "period") ?? "daily";
  if (!["daily", "weekly", "monthly"].includes(periodParam)) {
    return validationFail({ period: "Choose daily, weekly, or monthly." });
  }
  const period = periodParam as "daily" | "weekly" | "monthly";
  const anchor = queryValue(request, "date") ?? todayDateOnly();
  if (!isValidDateOnly(anchor)) {
    return validationFail({ date: "Choose a valid date." });
  }
  const { from, to } = periodBounds(period, anchor);
  const departmentId = queryValue(request, "department_id");

  const departments = departmentId
    ? db.departments.filter((d) => d.id === departmentId)
    : db.departments;

  // Per-department totals over the period.
  const deptRows = departments.map((dept) => {
    const series = departmentDailySeries(db, dept.id, undefined, from, to);
    const target = series.reduce((s, p) => s + p.target, 0);
    const actual = series.reduce((s, p) => s + p.actual, 0);
    const inspections = latestInspectionsInRange(db, from, to, dept.id);
    const quality = qualityStats(inspections);
    return {
      department_id: dept.id,
      department_name: dept.name,
      target,
      actual,
      efficiency_percent: target > 0 ? actual / target : null,
      pass_rate: quality.pass_rate,
      inspected_units: quality.inspected_units,
      defective_units: quality.defective_units,
      defect_rate: quality.defect_rate,
    };
  });

  // Breakdown buckets.
  const bucketKey = (date: string) =>
    period === "weekly" ? weekStart(date) : period === "monthly" ? monthStart(date) : date;
  const buckets = new Map<string, { target: number; actual: number }>();
  const deptSeries = departments.flatMap((dept) =>
    departmentDailySeries(db, dept.id, undefined, from, to),
  );
  for (const point of deptSeries) {
    const key = bucketKey(point.date);
    const entry = buckets.get(key) ?? { target: 0, actual: 0 };
    entry.target += point.target;
    entry.actual += point.actual;
    buckets.set(key, entry);
  }
  const inspections = latestInspectionsInRange(db, from, to, departmentId);
  const inspByBucket = new Map<string, { defective: number; inspected: number }>();
  for (const inspection of inspections) {
    const key = bucketKey(inspection.inspected_at.slice(0, 10));
    const entry = inspByBucket.get(key) ?? { defective: 0, inspected: 0 };
    entry.defective += inspection.defective_units;
    entry.inspected += inspection.submitted_units;
    inspByBucket.set(key, entry);
  }
  const breakdown = Array.from(buckets.keys())
    .sort()
    .map((key) => {
      const prod = buckets.get(key) ?? { target: 0, actual: 0 };
      const qual = inspByBucket.get(key) ?? { defective: 0, inspected: 0 };
      return {
        period_start: key,
        target: prod.target,
        actual: prod.actual,
        efficiency_percent: prod.target > 0 ? prod.actual / prod.target : null,
        inspected_units: qual.inspected,
        defective_units: qual.defective,
        defect_rate: qual.inspected > 0 ? qual.defective / qual.inspected : null,
      };
    });

  const allInspections = latestInspectionsInRange(db, from, to, departmentId);
  const totalsQuality = qualityStats(allInspections);
  const lowStock = db.inventory_items
    .filter((item) => item.quantity_on_hand <= item.reorder_level)
    .slice(0, 10)
    .map((item) => toInventoryItemWithRelations(db, item));

  const response: FactoryReportResponse = {
    period,
    date_from: from,
    date_to: to,
    totals: {
      target: breakdown.reduce((s, b) => s + b.target, 0),
      actual: breakdown.reduce((s, b) => s + b.actual, 0),
      efficiency_percent: null,
      pass_rate: totalsQuality.pass_rate,
      inspected_units: totalsQuality.inspected_units,
      defective_units: totalsQuality.defective_units,
      defect_rate: totalsQuality.defect_rate,
      low_stock_items: lowStock.length,
    },
    departments: deptRows,
    breakdown,
    top_defects: defectReasons(allInspections, 5),
    low_stock: lowStock,
  };
  const totalTarget = response.totals.target;
  response.totals.efficiency_percent =
    totalTarget > 0 ? response.totals.actual / totalTarget : null;
  return ok(response);
}

export function isAnalyticsRoute(path: string): boolean {
  return (
    path === "/analytics/factory-overview" ||
    path === "/analytics/target-vs-actual" ||
    path === "/analytics/defect-trend" ||
    path === "/analytics/material-usage" ||
    path === "/reports/factory"
  );
}

export function handleAnalyticsMaterialUsage(context: FeatureRequestContext): BackendResponse {
  const { request, db, user } = context;
  if (user.role !== "dept_head" && user.role !== "plant_manager" && user.role !== "admin") {
    return fail(403, "FORBIDDEN", "You do not have access to material usage analytics.");
  }
  const today = todayDateOnly();
  const dateFrom = queryValue(request, "date_from") ?? addDaysDateOnly(today, -6);
  const dateTo = queryValue(request, "date_to") ?? today;
  if (!isValidDateOnly(dateFrom) || !isValidDateOnly(dateTo) || dateFrom > dateTo) {
    return validationFail({ date_from: "Choose a valid date range." });
  }
  let departmentId = queryValue(request, "department_id");
  if (user.role === "dept_head") {
    if (!user.department_id) {
      return fail(403, "FORBIDDEN", "You can only view your own department material usage.");
    }
    if (departmentId && departmentId !== user.department_id) {
      return fail(403, "FORBIDDEN", "You can only view your own department material usage.");
    }
    departmentId = user.department_id;
  }
  if (departmentId && !db.departments.some((department) => department.id === departmentId)) {
    return fail(404, "NOT_FOUND", "Department not found.");
  }
  const totals = new Map<
    string,
    { inventory_item_id: string; item_name: string; unit: string; quantity_issued: number }
  >();
  for (const materialRequest of db.material_requests) {
    if (materialRequest.status !== "issued") continue;
    const createdDate = materialRequest.created_at.slice(0, 10);
    if (createdDate < dateFrom || createdDate > dateTo) continue;
    const order = db.production_orders.find(
      (item) => item.id === materialRequest.production_order_id,
    );
    if (!order) continue;
    if (departmentId && order.department_id !== departmentId) continue;
    const item = db.inventory_items.find((entry) => entry.id === materialRequest.inventory_item_id);
    if (!item) continue;
    const current = totals.get(item.id) ?? {
      inventory_item_id: item.id,
      item_name: item.name,
      unit: item.unit,
      quantity_issued: 0,
    };
    current.quantity_issued += materialRequest.quantity_issued;
    totals.set(item.id, current);
  }
  const items = Array.from(totals.values()).sort(
    (a, b) =>
      a.item_name.localeCompare(b.item_name) ||
      a.inventory_item_id.localeCompare(b.inventory_item_id),
  );
  return ok({ items });
}
