# FactoryOS Frontend Progress

Scope: frontend only, built phase by phase. Status values: `todo`, `in progress`, `done`, `deferred`.

`admin` has access to every authenticated route through the "All areas" group. "Backend dependency" names what the real API must enforce or supply; until then the route runs against the mock adapter (`NEXT_PUBLIC_USE_MOCKS=true`, development only).

## Routes

| Route | Phase | Allowed roles | Status | Endpoints used | Backend dependency |
| --- | --- | --- | --- | --- | --- |
| `/` | Existing | public | done | none | none |
| `/login` | 1 | public | todo | `POST /auth/login`, `GET /auth/csrf` | httpOnly cookie session, CSRF, 401 generic error, 429 rate limit |
| `/forbidden` | 1 | authenticated | todo | `GET /auth/session` | 403 handling / role check |
| `not-found` (404) | 1 | public | todo | none | none |
| `error` (500) | 1 | public | todo | none | none |
| `/dashboard` | 1 | all authenticated | todo | `GET /auth/session` | session role -> home redirect |
| `/account` | 1 | all authenticated | todo | `GET /auth/session`, `POST /auth/change-password` | password policy, forced change via `must_change_password` |
| `/dev/kit` | 1 | development only | todo | none | none (`notFound()` in production) |
| `/orders` | 2 | admin, dept_head, supervisor (assigned), plant_manager (read-only) | todo | `GET /production-orders` | scoped listing, pagination/sort/filter |
| `/orders/new` | 2 | admin, dept_head | todo | `GET /skus`, `GET /departments`, `GET /production-lines`, `GET /users`, `GET /production-orders/batch-preview`, `POST /production-orders` | server-generated batch code, role check |
| `/orders/[id]` | 2 | admin, dept_head, supervisor (assigned), plant_manager (read-only) | todo | `GET /production-orders/{id}`, `GET /production-orders/{id}/work-logs`, `GET /production-orders/{id}/material-requests`, `GET /production-orders/{id}/qc-inspections`, `GET /production-orders/{id}/stock-movements`, `POST /production-orders/{id}/status` | status transition enforcement, role check |
| `/supervisor` | 3 | supervisor | todo | `GET /lines/{id}/summary`, `GET /analytics/target-vs-actual`, `GET /work-logs` | line scoping from session |
| `/supervisor/team` | 3 | supervisor | todo | `GET /lines/{id}/team` | line scoping, attendance data |
| `/supervisor/assignments` | 3 | supervisor | todo | `GET /assignments`, `POST /assignments`, `GET /production-orders`, `GET /lines/{id}/team` | line scoping, assignment validation |
| `/supervisor/reviews` | 3 | supervisor | todo | `GET /work-logs`, `POST /work-logs/{id}/approve`, `POST /work-logs/{id}/reject` | no bulk approve, reason requirement, non-optimistic updates |
| `/supervisor/requests` | 3 | supervisor | todo | `GET /material-requests`, `POST /material-requests`, `GET /line-issues`, `POST /line-issues`, `POST /line-issues/{id}/resolve` | line scoping, stock checks |
| `/worker` | 4 | worker | todo | `GET /worker/shift`, `GET /worker/tasks`, `GET /worker/submissions`, `GET /attendance/me` | self-only data scoping |
| `/worker/tasks` | 4 | worker | todo | `GET /worker/tasks`, `PATCH /worker/tasks/{id}/complete` | assignment ownership check |
| `/worker/hours` | 4 | worker | todo | `GET /worker/shift`, `POST /attendance/clock-in`, `POST /attendance/clock-out`, `GET /attendance/me`, `POST /attendance/me/manual` | self-only data, server timestamps |
| `/worker/output` | 4 | worker | todo | `GET /skus`, `GET /production-orders`, `GET /worker/submissions`, `POST /work-logs` | ownership, batch validation |
| `/qc` | 5 | qc_inspector | todo | `GET /qc/summary`, `GET /qc/queue`, `GET /qc/defect-trend`, `GET /qc/top-defects` | QC scoping, aggregate accuracy |
| `/qc/inspect/[logId]` | 5 | qc_inspector | todo | `GET /qc/queue/{logId}`, `POST /qc/inspections` | passed + defective <= submitted, single inspection per log |
| `/qc/history` | 5 | qc_inspector | todo | `GET /qc/inspections`, `GET /qc/defect-trend`, `GET /qc/top-defects` | pagination, filters, analytics |
| `/inventory` | 6 | inventory_manager | todo | `GET /inventory/summary`, `GET /inventory/items` | aggregate accuracy |
| `/inventory/stock` | 6 | inventory_manager | todo | `GET /inventory/items`, `POST /inventory/items/{id}/receive` | stock ledger integrity |
| `/inventory/requests` | 6 | inventory_manager | todo | `GET /material-requests`, `POST /material-requests/{id}/approve`, `POST /material-requests/{id}/reject`, `POST /material-requests/{id}/issue`, `GET /inventory/receiving-queue`, `POST /inventory/receiving` | insufficient-stock guard, QC-passed guard, stock movements |
| `/inventory/ledger` | 6 | inventory_manager | todo | `GET /stock-movements`, `GET /dispatch-logs`, `POST /dispatch-logs` | immutable ledger, stock decrement |
| `/department` | 7 | dept_head | todo | `GET /departments/{id}/overview`, `GET /analytics/target-vs-actual`, `GET /analytics/material-usage` | department scoping from session |
| `/department/lines` | 7 | dept_head | todo | `GET /departments/{id}/people`, `GET /production-lines`, `PATCH /users/{id}/assignment`, `GET /line-issues`, `POST /line-issues/{id}/resolve` | same-department move validation, escalation scoping |
| `/plant` | 8 | plant_manager | todo | `GET /analytics/factory-overview`, `GET /analytics/target-vs-actual`, `GET /analytics/defect-trend`, `GET /inventory/items`, `GET /line-issues` | cross-department aggregates, read-only enforcement |
| `/plant/reports` | 8 | plant_manager | todo | `GET /reports/factory` | daily/weekly/monthly aggregation |
| `/admin` | 9 | admin | todo | `GET /analytics/factory-overview`, `GET /admin/summary` | cross-system summary |
| `/admin/users` | 9 | admin | todo | `GET /users`, `POST /users`, `GET /users/{id}`, `PATCH /users/{id}`, `POST /users/{id}/deactivate`, `GET /users/{id}/activity` | role-change and deactivation authorization, audit logging |
| `/admin/organization` | 9 | admin | todo | `GET /departments`, `POST /departments`, `PATCH /departments/{id}`, `GET /production-lines`, `POST /production-lines`, `PATCH /production-lines/{id}`, `GET /skus`, `POST /skus`, `PATCH /skus/{id}` | referential integrity, audit logging |
| `/admin/audit` | 9 | admin | todo | `GET /audit-logs` | redacted audit payloads, pagination/filters |

`/orders` and `/orders/[id]` reuse the Phase 2 implementation for the department head (Phase 7) and admin "All areas" (Phase 9).

## Phase log

- **Phase 0 — Housekeeping: done.** README paths corrected to `frontend`, `.playwright-mcp/` ignored, `frontend/.env.example` added, dependencies installed with plain `npm install` (no peer-dependency workaround needed), tracking docs and image-slot registry created.
- **Phases 1–10 — todo.**

## Blocked / deferred

None currently.
