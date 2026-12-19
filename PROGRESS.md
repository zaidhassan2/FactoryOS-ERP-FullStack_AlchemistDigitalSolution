# FactoryOS Frontend Progress

Scope: frontend only, built phase by phase. Status values: `todo`, `in progress`, `done`, `deferred`.

`admin` has access to every authenticated route through the "All areas" group. "Backend dependency" names what the real API must enforce or supply; until then Phase 1 auth/account runs against the mock adapter (`NEXT_PUBLIC_USE_MOCKS=true`, development only), and feature endpoints will be added to it with their phases.

## Routes

| Route | Phase | Allowed roles | Status | Endpoints used | Backend dependency |
| --- | --- | --- | --- | --- | --- |
| `/` | Existing | public | done | none | none |
| `/login` | 1 | public | done | `POST /auth/login`, `GET /auth/csrf` (`GET /dev/mock/accounts` in mock mode) | httpOnly cookie session, CSRF, generic 401, 429 rate limit |
| `/forbidden` | 1 | authenticated | done | none | middleware session and role guard redirects denied routes here |
| `not-found` (404) | 1 | public | done | none | none |
| `error` (500) | 1 | public | done | none | none |
| `/dashboard` | 1 | all authenticated | done | `GET /auth/session` (client fallback; middleware redirects first) | session role -> role home redirect |
| `/account` | 1 | all authenticated | done | `GET /auth/session`, `POST /auth/change-password` | password policy, forced change via `must_change_password` |
| `/dev/kit` | 1 | development only | done | none | none (`notFound()` in production) |
| `/orders` | 2 | admin, dept_head, supervisor (assigned), plant_manager (read-only) | done | `GET /production-orders` | scoped listing, pagination/sort/filter |
| `/orders/new` | 2 | admin, dept_head | done | `GET /skus`, `GET /departments`, `GET /production-lines`, `GET /users`, `GET /production-orders/batch-preview`, `POST /production-orders` | server-generated batch code, role check |
| `/orders/[id]` | 2 | admin, dept_head, supervisor (assigned), plant_manager (read-only) | done | `GET /production-orders/{id}`, `GET /production-orders/{id}/work-logs`, `GET /production-orders/{id}/material-requests`, `GET /production-orders/{id}/qc-inspections`, `GET /production-orders/{id}/stock-movements`, `POST /production-orders/{id}/status` | status transition enforcement, role check |
| `/supervisor` | 3 | supervisor | done | `GET /lines/{id}/summary`, `GET /lines/{id}/team`, `GET /production-orders` | line scoping from session |
| `/supervisor/team` | 3 | supervisor | done | `GET /lines/{id}/team` | line scoping, attendance data |
| `/supervisor/assignments` | 3 | supervisor | done | `GET /assignments`, `POST /assignments`, `GET /production-orders`, `GET /lines/{id}/team` | line scoping, assignment validation |
| `/supervisor/reviews` | 3 | supervisor | done | `GET /work-logs`, `POST /work-logs/{id}/approve`, `POST /work-logs/{id}/reject` | no bulk approve, reason requirement, non-optimistic updates |
| `/supervisor/requests` | 3 | supervisor | done | `GET /material-requests`, `POST /material-requests`, `GET /line-issues`, `POST /line-issues`, `POST /line-issues/{id}/resolve` | line scoping, stock checks |
| `/worker` | 4 | worker | done | `GET /worker/shift`, `GET /worker/tasks`, `GET /worker/submissions`, `GET /attendance/me` | self-only data scoping |
| `/worker/tasks` | 4 | worker | done | `GET /worker/tasks`, `PATCH /worker/tasks/{id}/complete` | assignment ownership check |
| `/worker/hours` | 4 | worker | done | `GET /worker/shift`, `POST /attendance/clock-in`, `POST /attendance/clock-out`, `GET /attendance/me`, `POST /attendance/me/manual` | self-only data, server timestamps |
| `/worker/output` | 4 | worker | done | `GET /production-orders`, `GET /worker/submissions`, `POST /work-logs` | ownership, batch validation |
| `/qc` | 5 | qc_inspector | done | `GET /qc/summary`, `GET /qc/queue`, `GET /qc/defect-trend`, `GET /qc/top-defects` | QC scoping, aggregate accuracy |
| `/qc/inspect/[logId]` | 5 | qc_inspector | done | `GET /qc/queue/{logId}`, `POST /qc/inspections` | passed + defective <= submitted, single inspection per log |
| `/qc/history` | 5 | qc_inspector | done | `GET /qc/inspections`, `GET /qc/defect-trend`, `GET /qc/top-defects` | pagination, filters, analytics |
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

Phase 1 adds minimal authenticated placeholder pages at every role home (`/worker`, `/supervisor`, `/qc`, `/inventory`, `/department`, `/plant`, `/admin`) so post-login redirects, `/dashboard`, and role guards are functional and testable; the real dashboards and all sub-routes remain `todo` for their phases.

## Phase log

- **Phase 0 — Housekeeping: done.** README paths corrected to `frontend`, `.playwright-mcp/` ignored, `frontend/.env.example` added, dependencies installed with plain `npm install` (no peer-dependency workaround needed), tracking docs and image-slot registry created.
- **Phase 1 — Foundation: done.** Implemented the authenticated app shell, httpOnly cookie auth design with memory-only CSRF, middleware route protection and role guards (`src/lib/rbac.ts`), generic login errors and banners, forced first-login password change, `/dashboard` role-home redirect, `/forbidden`, 404/500 boundaries, `/account` profile and password change, and the development-only `/dev/kit` showcase. Added the shared UI kit (AppShell, PageHeader, StatCard, DataTable, FilterBar, Pagination, StatusBadge, EmptyState, ErrorState, skeletons, ConfirmDialog, Modal, Drawer, FormField/Input/Select/DateRangeFilter, ChartCard, ImageSlot, BrandLogo, UserAvatar, toast/query providers). Added the stateful localStorage mock adapter (`NEXT_PUBLIC_USE_MOCKS=true`, non-production only) with 15 seeded users, role demo accounts, dev role switch/reset controls, and a build-time guard that fails production builds if mocks are enabled. Added CSP/security headers. Verified lint, `tsc --noEmit`, production build, mock-enabled build failure, mock-mode flows at 360px and 1440px, all seven role logins/redirects and denied-route redirects, `/account` validation/change/forced flow, `/dev/kit` dialogs/drawers/charts, 404 and landing page, and production `/dev/kit` prerendered as 404 with no mocks.
- **Phase 2 — Production Orders: done.** Implemented `/orders` (role-scoped list with debounced search, status/department/due-date filters, sorting, pagination, loading/empty/error states, and read-only plant-manager view), `/orders/new` (admin/dept_head only with department-scoped SKUs/lines/active supervisors, live batch-code preview, Zod + server field validation, options/preview error recovery, and redirect to detail after create), and `/orders/[id]` (order summary, progress, status history, tabbed work-log/material-request/QC/stock-movement tables with pagination and empty/error states, complete/cancel ConfirmDialogs with reason validation and 409 handling, and read-only supervisor/plant-manager views). Added Phase 2 mock endpoints and relation mapping (`src/mocks/features.ts`, `handler.ts`), typed services/hooks, date/order validation, `StatusBadge` stock in/out mappings, and enriched seed data (approved work log, passed QC inspection, and audit history for completed order 503). Verified lint, `tsc --noEmit`, production build, mock-enabled build failure, admin/dept_head/supervisor/plant_manager scoping, forbidden/404 states, create + batch preview, terminal/pending-work-log completion conflicts, complete/cancel flows, list filters/sort/pagination/error recovery, and 360px/1440px layouts with no console/hydration errors.
- **Phase 3 — Line Supervisor: done.** Implemented the supervisor dashboard with line summary cards, target-vs-actual chart, quick actions, and pending-review preview; team page with shift filter and attendance states; assignments page with paginated list and create-assignment modal; reviews page with debounced batch/status filters, approve action, and reject modal requiring a reason; and requests page with material-request and line-issue tabs, creation modals, resolve/escalate actions, pagination, and four-state tables. Added typed services/hooks, Zod validation, line-scoped mock endpoints for summaries, teams, assignments, work-log review, material requests, and line issues, plus stateful mock mutations and audit records. Updated `GET /production-orders` contract/service/mock support with optional `line_id` filtering. Verified lint, `tsc --noEmit`, and production build.
- **Phase 4 — Worker: done.** Implemented the worker dashboard with shift status, elapsed time, assigned tasks, recent submissions, hours summary, clock in/out actions, and task/submission previews; tasks page with status filter, pagination, and mark-done action; hours page with clock in/out, break duration modal, manual shift log form, and paginated attendance history with summary totals; and output page with submission history table, rejection reasons, and create-submission modal linked to assigned orders. Added typed worker service/hooks, Zod validation for work logs, clock-out, and manual attendance, plus stateful mock endpoints for shift status, tasks, task completion, submissions, work-log creation, clock in/out, attendance history, and manual attendance with self-only scoping and audit records. Verified lint, `tsc --noEmit`, and production build.
- **Phase 5 — QC Inspector: done.** Implemented the QC dashboard with summary cards (awaiting inspection, pass rate, defects, inspected today), defect trend chart, top defect reasons, and inspection queue preview; inspection detail page with batch summary, passed/defective unit inputs, defect reason selection, result selection, confirmation checkbox, and validation; and history page with batch/result/date filters, pagination, and inspection table. Added typed QC service/hooks, Zod validation for inspection payloads, and stateful mock endpoints for summary, queue, queue detail, inspection creation, history, defect trend, and top defects with role scoping and audit records. Verified lint, `tsc --noEmit`, and production build.
- **Phases 6–10 — todo.**

## Blocked / deferred

None currently.
