# FactoryOS API Contract

This is the frontend-to-backend contract. The UI only ever calls these endpoints through `frontend/src/lib/api.ts` (implemented in Phase 1) and typed service functions in `frontend/src/services/*`. Until the backend exists, the mock adapter in `frontend/src/mocks` implements the Phase 1 auth, session, CSRF, and account endpoints plus the dev-only mock controls; feature endpoints are added to the mock adapter alongside their phases.

## Conventions

- **Base URL**: `/api` (same-origin proxy). The Next.js server rewrites `/api/:path*` to `${BACKEND_URL}/:path*`. All requests use `credentials: "include"`. `BACKEND_URL` is a server-only environment variable (not `NEXT_PUBLIC_*`).
- **Auth**: password login issues an `httpOnly`, `Secure`, `SameSite=Lax`, `Path=/` session cookie named `factoryos_session` (8 hour max age, matching `SESSION_MAX_AGE_SECONDS`). The cookie is first-party through the `/api` proxy. In real mode no tokens are stored in `localStorage`, `sessionStorage`, or JS-readable cookies. Mock mode uses a dev-only signed cookie instead (see Mock adapter behavior); mocks never run in production. The backend still enforces strict CORS for the frontend origin and keeps `SameSite=Lax`, `HttpOnly`, `Secure`.
- **CSRF**: `GET /auth/csrf` (also returned by `GET /auth/session`) returns a token kept in memory by the API client; every `POST`, `PUT`, `PATCH`, `DELETE` sends it as `X-CSRF-Token`. A missing/invalid token returns `403 CSRF_INVALID`; the client refreshes the token and retries once before surfacing an error.
- **Roles** (role keys): `worker`, `supervisor`, `qc_inspector`, `inventory_manager`, `dept_head`, `plant_manager`, `admin`. `admin` may call every route except worker self-service (`/worker/*` routes and worker-only actions). The backend derives actor id and role from the session; clients never send `actor_id` or `role` for themselves.
- **Dates**: ISO 8601 UTC strings on the wire (e.g. `2026-12-19T08:30:00.000Z`); date-only filters use `YYYY-MM-DD` interpreted in the plant timezone (default `Asia/Karachi`). UI displays in the user's local timezone with `date-fns`.
- **Pagination envelope** (all list endpoints unless noted):
  ```json
  {
    "items": [],
    "page": 1,
    "page_size": 20,
    "total": 0,
    "total_pages": 0
  }
  ```
  Query params: `page` (>=1), `page_size` (default 20, max 100), `sort` (column key), `order` (`asc` | `desc`), plus endpoint filters. Search params are debounced by the client and matched case-insensitively by the server.
- **Error envelope** (all non-2xx responses):
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human readable summary",
      "field_errors": { "field_name": "message" }
    }
  }
  ```
  Standard codes: `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `CSRF_INVALID` (403), `NOT_FOUND` (404), `VALIDATION_ERROR` (422), `CONFLICT` (409), `RATE_LIMITED` (429), `INTERNAL` (500).
- **401 handling**: an API 401 redirects to `/login?reason=expired` with a toast, except login attempts (handled inline with the generic error) and `/auth/csrf`. **403 handling**: a non-CSRF 403 on a GET request sends an authenticated user to `/forbidden`; on a mutation (POST/PUT/PATCH/DELETE) it shows a toast with the server message and stays on the page. Never silently hides data. **Login 401** always returns the generic message `Invalid email or password`.
- **Allowed roles** below include `admin` implicitly for every authenticated endpoint unless stated otherwise.

## Schema addition

- `users.must_change_password` (boolean, default `true` for admin-created accounts). Returned on `/auth/session` and `/users/{id}`. When true, the post-login flow forces `/account` to change the password before any other route is usable; `POST /auth/change-password` sets it to `false`.

## Session and route protection

- Public routes are `/` and `/login`; every other known app route requires a session. Unauthenticated requests redirect to `/login?next=<path+query>`, and login returns there after success only if the signed-in role can access it; otherwise login lands on the role home.
- Role home mapping: `worker` -> `/worker`, `supervisor` -> `/supervisor`, `qc_inspector` -> `/qc`, `inventory_manager` -> `/inventory`, `dept_head` -> `/department`, `plant_manager` -> `/plant`, `admin` -> `/admin`. `/dashboard` redirects to the authenticated user's role home.
- Middleware (`frontend/src/middleware.ts`) enforces route access centrally using `frontend/src/lib/rbac.ts`. In real mode it calls `GET /auth/session` server-side with a 3-second timeout, forwarding the incoming cookie headers; in mock mode it verifies the dev session token. On network failure or timeout it renders a 503 "Service temporarily unavailable" page (does not redirect to `/login`). Denied known routes redirect to `/forbidden`. Admin can access every authenticated route except worker self-service. The backend must enforce the same rules on every endpoint.
- When `must_change_password = true`, login resolves to `/account?force=1`, and middleware redirects any other authenticated route to `/account?force=1` until `POST /auth/change-password` succeeds and refreshes the session flag. On success the client updates the cached session and continues to the role home.
- Unknown paths are not auth-intercepted and fall through to the 404 page. `/dev/kit` calls `notFound()` in production once a session reaches it.
- Login banner query values supported on `/login`: `reason=expired` and `reason=forbidden`.

## Validation rules (client Zod mirrors, server enforces)

| Rule | Constraint |
| --- | --- |
| Email | valid email, trimmed, lowercased, max 254 chars |
| Password | min 10, max 128 chars, at least 1 lowercase, 1 uppercase, 1 digit, 1 symbol; no whitespace-only |
| Full name / titles | 2–120 chars, trimmed |
| Codes (dept/line/SKU) | 2–24 chars, uppercase letters, digits, hyphen; unique |
| Reasons (`reject`, cancel) | required, 5–500 chars, trimmed |
| Notes / descriptions | max 1000 chars, trimmed |
| Resolution note | 5–500 chars, trimmed |
| Batch code | read-only pattern `^[A-Z]{3}-\d{4}-\d{3}$` (e.g. `BTC-2412-001`); server generated |
| Hours (`hours_worked`) | number `> 0` and `<= 24` for work logs, at most 2 decimals; net attendance shift hours must be `> 0` and `<= 24` |
| Break duration | integer `0–480` minutes |
| Quantities (`target_quantity`, `units_completed`, `quantity_*`, `passed_units`, `defective_units`, `unit_target`, stock) | integer `>= 0` and `<= 1,000,000`; `target_quantity` and `unit_target` `>= 1` |
| QC units | `passed_units + defective_units === submitted_units` exactly; result `passed` requires `passed_units >= 1` (defective units are allowed as scrap); `hold_for_rework` sends nothing to stock and allows re-inspection only when it is the latest inspection on the work log; result `rejected` requires `passed_units = 0` and is terminal; `defect_reason` required when `defective_units > 0`; `defect_notes` required (min 5) when `defect_reason = "other"`. Only the latest inspection per work log counts for the queue, receiving, order completed quantity, and analytics. |
| Enums | only the values documented per field; unknown values rejected |
| Clock times | `clock_out > clock_in`; shift duration minus break `> 0` and `<= 24` hours |
| Date ranges | `date_from <= date_to`; due dates and work dates are valid `YYYY-MM-DD` |
| Ids | UUID strings; generated server-side |
| Actor/role | never accepted from request bodies; derived from session |

## Shared entity shapes (snake_case, matching future DB)

- **departments**: `id`, `name`, `code`, `head_user_id` (nullable), `created_at`, `updated_at`. With relations: `head_user` (public user summary), `line_count`, `active_order_count`.
- **users**: `id`, `full_name`, `email`, `role`, `department_id` (nullable), `line_id` (nullable), `supervisor_id` (nullable), `shift` (`morning` | `evening` | `night`, nullable), `is_active`, `must_change_password`, `last_login_at`, `created_at`, `updated_at`. Never includes `password_hash`. `SessionUser` adds `department_name`, `line_name`, `supervisor_name`, `avatar_src` (nullable), `home_route`.
- **production_lines**: `id`, `department_id`, `name`, `code`, `shift_pattern` (`single` | `double` | `triple`), `is_active`, `created_at`, `updated_at`; relations `department_name`, `supervisor_id`, `supervisor_name`, `worker_count`.
- **products_skus**: `id`, `code`, `name`, `unit` (`pcs` | `kg` | `m` | `box` | `litre`), `department_id`, `default_daily_target` (integer >= 0), `is_active`, `created_at`, `updated_at`; relation `department_name`.
- **inventory_items**: `id`, `item_type` (`raw_material` | `finished_good`), `sku_id` (nullable; required for finished goods), `name`, `code`, `unit`, `quantity_on_hand` (integer >= 0), `reorder_level` (integer >= 0), `location` (nullable), `updated_at`; relations `sku_code`, `sku_name`.
- **production_orders**: `id`, `order_number` (e.g. `PO-2026-0001`), `sku_id`, `department_id`, `line_id`, `supervisor_id`, `batch_code`, `target_quantity`, `completed_quantity` (derived from QC-passed/approved logs), `due_date` (`YYYY-MM-DD`), `status` (`pending` | `in_progress` | `completed` | `cancelled`), `cancel_reason` (nullable), `created_by`, `created_at`, `updated_at`, `completed_at` (nullable); relations `sku`, `department_name`, `line_name`, `supervisor_name`, `creator_name`.
- **work_and_output_logs**: `id`, `production_order_id`, `assignment_id` (nullable), `worker_id`, `line_id`, `sku_id`, `batch_code`, `work_date` (`YYYY-MM-DD`), `hours_worked` (number), `target_quantity`, `units_completed`, `notes` (nullable), `status` (`submitted` | `approved` | `rejected`), `rejection_reason` (nullable), `submitted_at`, `reviewed_by` (nullable), `reviewed_at` (nullable), `created_at`; relations `worker_name`, `reviewer_name`, `sku_name`, `order_number`.
- **qc_inspections**: `id`, `work_log_id`, `production_order_id`, `batch_code`, `sku_id`, `submitted_units`, `passed_units`, `defective_units`, `defect_reason` (enum / other text, nullable when zero defects), `defect_notes` (nullable), `result` (`passed` | `hold_for_rework` | `rejected`), `inspector_id`, `inspected_at`, `received_into_stock` (boolean), `created_at`; relations `inspector_name`, `sku_name`.
- **stock_movements**: `id`, `inventory_item_id`, `movement_type` (`in` | `out`), `quantity` (integer >= 0), `reference_type` (`material_request` | `receiving` | `dispatch` | `adjustment`), `reference_id` (nullable), `batch_code` (nullable), `notes` (nullable), `recorded_by`, `created_at`; relations `item_name`, `item_code`, `recorder_name`.
- **audit_logs**: `id`, `actor_id`, `actor_name`, `actor_role`, `action` (string, e.g. `order.created`, `user.role_changed`), `table_name`, `target_id`, `details` (redacted JSON object; never contains password hashes or tokens), `created_at`.
- **production_assignments** (supporting table for `/supervisor/assignments` and `/worker/tasks`): `id`, `production_order_id`, `worker_id`, `line_id`, `unit_target` (integer >= 1), `status` (`assigned` | `done` | `cancelled`), `assigned_by`, `assigned_at`, `completed_at` (nullable); relations `worker_name`, `order_number`, `sku_name`, `batch_code`.
- **attendance_records** (supporting table for worker clock in/out): `id`, `user_id`, `work_date`, `clock_in`, `clock_out` (nullable), `break_minutes` (integer >= 0), `source` (`clock` | `manual`), `notes` (nullable), `created_at`, `updated_at`.
- **material_requests**: `id`, `production_order_id`, `inventory_item_id`, `requested_by`, `line_id`, `quantity_requested` (integer >= 1), `quantity_issued` (integer >= 0), `status` (`requested` | `approved` | `issued` | `rejected`), `rejection_reason` (nullable), `notes` (nullable), `created_at`, `updated_at`, `decided_by` (nullable); relations `item_name`, `item_code`, `requester_name`, `order_number`, `batch_code`.
- **line_issues**: `id`, `line_id`, `production_order_id` (nullable), `issue_type` (`downtime` | `material_shortage`), `severity` (`low` | `medium` | `high` | `critical`), `title` (nullable, <=120), `notes`, `status` (`open` | `resolved`), `escalated` (boolean), `escalation_note` (nullable), `escalated_at` (nullable), `resolution_note` (nullable), `reported_by`, `resolved_by` (nullable), `created_at`, `resolved_at` (nullable); relations `line_name`, `reporter_name`, `resolver_name`.
- **dispatch_logs**: `id`, `inventory_item_id`, `sku_id` (nullable), `quantity` (integer >= 1), `destination`, `reference` (nullable, <=60), `notes` (nullable), `dispatched_at`, `recorded_by`, `created_at`; relations `item_name`, `sku_code`, `recorder_name`.

## Endpoints

### Auth and account

#### `GET /auth/session`
Allowed roles: any authenticated (401 if no session). Response: `{ "user": SessionUser, "csrf_token": string }`. Used by middleware, app shell, guards, `/account`, `/dashboard`.

#### `POST /auth/login`
Allowed roles: public. Request: `{ "email": string, "password": string }`. Validation: email format, password non-empty <=128. Response `200`: `{ "user": SessionUser }` and sets `Set-Cookie: factoryos_session=<opaque>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`. Mock mode sets the dev-only `factoryos_mock_session` cookie instead (see Mock adapter behavior). Errors: `401 INVALID_CREDENTIALS` generic `Invalid email or password` (no enumeration; unknown email, wrong password, and inactive account all receive the same message); `422 VALIDATION_ERROR` for malformed input; `429 RATE_LIMITED` with message `Too many attempts. Try again in a few minutes.`

#### `POST /auth/logout`
Allowed roles: any authenticated. Request: none. Response `204`, clears `factoryos_session` (mock: `factoryos_mock_session`).

#### `GET /auth/csrf`
Allowed roles: public/authenticated. Response `200`: `{ "csrf_token": string }`. Token kept in memory only; the API client fetches it on mutation when missing and retries once after `CSRF_INVALID`.

#### `POST /auth/change-password`
Allowed roles: any authenticated (also used when `must_change_password = true`). Request: `{ "current_password": string, "new_password": string }`. Validation: password rules above; new password must differ from current. Response `204`; sets `must_change_password = false`, refreshes the caller's session so the forced-change flag clears, and invalidates other sessions. Errors: `422 INVALID_CURRENT_PASSWORD` with `error.field_errors.current_password = "Current password is incorrect"` when the current password is wrong (401 is reserved for an expired/missing session); `422 VALIDATION_ERROR` for weak or unchanged passwords; `401 UNAUTHENTICATED` if not signed in.

### Organization read endpoints

#### `GET /departments`
Allowed roles: all authenticated. Query: `include_inactive` (default false). Response: `{ "items": Department[] }` (non-paginated; small list) with `head_user`, `line_count`, `active_order_count`. Used by order form, admin organization, filters.

#### `POST /departments` and `PATCH /departments/{id}` (admin)
Request create: `{ "name": string, "code": string, "head_user_id"?: uuid | null }`. Patch: partial of same. Validation: name 2–80, code pattern + unique, head_user_id must reference an active user with role `dept_head`. Response: `Department`. Audit action `department.created` / `department.updated`.

#### `GET /production-lines`
Allowed roles: all authenticated. Scope: dept_head and supervisor see only lines in their own department; admin and plant_manager see all lines. Query: `department_id?`, `include_inactive?`. Response: `{ "items": ProductionLine[] }`. Used by order form, department lines, filters, supervisor context.

#### `POST /production-lines` and `PATCH /production-lines/{id}` (admin)
Request create: `{ "department_id": uuid, "name": string, "code": string, "shift_pattern": "single"|"double"|"triple", "supervisor_id"?: uuid | null }`. Patch partial. Validation: name 2–80, code pattern unique, supervisor role `supervisor` in same department when set. Response: `ProductionLine`. Audit `line.created` / `line.updated`.

#### `GET /skus`
Allowed roles: all authenticated. Query: `page`, `page_size`, `search`, `department_id`, `include_inactive`. Response: paginated `ProductSku[]`. Used by order form, worker output, admin organization, inventory.

#### `POST /skus` and `PATCH /skus/{id}` (admin)
Request create: `{ "code": string, "name": string, "unit": "pcs"|"kg"|"m"|"box"|"litre", "department_id": uuid, "default_daily_target": integer >= 0 }`. Patch partial. Validation per table; code/name unique. Response: `ProductSku`. Audit `sku.created` / `sku.updated`.

### Users and admin

#### `GET /users`
Allowed roles: admin (all); dept_head (own department only); supervisor (own line only, worker role only); plant_manager (read-only active users for display names). Query: `page`, `page_size`, `search` (name/email), `role`, `department_id`, `line_id`, `status` (`active` | `inactive`), `sort`. Response: paginated `User[]` without sensitive fields; scoped by caller role. Used by admin users list, order form supervisor selection, supervisor team lookups.

#### `POST /users` (admin)
Request: `{ "full_name": string, "email": string, "role": RoleKey, "department_id"?: uuid | null, "line_id"?: uuid | null, "supervisor_id"?: uuid | null, "shift"?: "morning"|"evening"|"night"|null, "temporary_password": string }`. Validation: name/email rules, email unique, role valid, password rules, department required for non-admin roles that need one (`dept_head`, `supervisor`, `worker`, `qc_inspector`, `inventory_manager`), line required for `worker` (and optional for supervisor) and must belong to department, supervisor must be `supervisor` in same department. Server sets `must_change_password = true`. Response `201`: `User` (never returns password/hash). Audit `user.created` (no password in details).

#### `GET /users/{id}`
Allowed roles: admin; dept_head for own department; self. Response: `User` plus `department_name`, `line_name`, `supervisor_name` and `shift`. Used by admin user drawer, account header.

#### `PATCH /users/{id}` (admin)
Request partial: `{ "full_name"?, "email"?, "role"?, "department_id"?, "line_id"?, "supervisor_id"?, "shift"? }`. Validation as create plus referential consistency (line belongs to department, supervisor role/location). Changing role requires `role` to be a valid enum; server records previous -> new in audit. Response: `User`. Audit `user.updated`, `user.role_changed` (details `{ from, to }`), `user.transferred` (`{ from_department_id, to_department_id }`). High-impact: UI confirms with target name.

#### `POST /users/{id}/deactivate` (admin)
Request: `{ "reason"?: string }` (max 500). Response: `User` with `is_active: false`; prevents login and revokes sessions. Cannot deactivate own account (409). Audit `user.deactivated`.

#### `GET /users/{id}/activity` (admin)
Query: `limit` (default 10, max 50). Response: `{ "items": AuditLog[] }` (redacted). Used by user drawer.

#### `GET /admin/summary`
Allowed roles: admin. Query: `date?` (YYYY-MM-DD, default today in plant timezone). Response: `{ "active_users_by_role": Record<RoleKey, number>, "inactive_users": number, "open_line_issues": number, "pending_qc": number, "pending_reviews": number, "pending_material_requests": number }`.

#### `GET /audit-logs` (admin)
Query: `page`, `page_size`, `actor_id`, `action` (prefix match, e.g. `user.`), `table_name`, `date_from`, `date_to`, `search`, `sort` (`created_at` default desc). Response: paginated `AuditLog[]`. `details` is a safe redacted object; password hashes/tokens are never returned.

### Production orders

#### `GET /production-orders`
Allowed roles: admin, dept_head (own department), supervisor (orders where `supervisor_id = session user` or on own line), plant_manager (read-only all), worker (own assigned orders only via `/worker/tasks`; direct list limited to orders with active assignments to them if used by output form). Query: `page`, `page_size`, `status` (`pending`|`in_progress`|`completed`|`cancelled`), `department_id`, `batch` (substring), `search`, `date_from`, `date_to` (on `created_at` or `due_date`? contract: filter by `due_date` when `date_field=due_date`, default `created_at`; UI date range filters `due_date` via `date_field=due_date`), `date_field` (`created_at` | `due_date`), `line_id` (optional server-scoped filter), `sort` (`created_at`|`due_date`|`batch_code`|`status`), `order`. Response: paginated `ProductionOrder[]`. Server scopes rows by role regardless of query.

#### `GET /production-orders/batch-preview`
Allowed roles: admin, dept_head. Query: `department_id`. Response: `{ "batch_code": string }` preview of the next server-assigned batch code (`<DEPT_PREFIX>-<YYMM>-<NNN>`, e.g. `BTC-2412-001`). Mock mode computes the same format locally.

#### `POST /production-orders`
Allowed roles: admin, dept_head (own department only; 403 otherwise). Request: `{ "sku_id": uuid, "department_id": uuid, "line_id": uuid, "supervisor_id": uuid, "target_quantity": integer >= 1, "due_date": "YYYY-MM-DD" }`. Validation: SKU belongs to department, line belongs to department, supervisor is active supervisor in department, due_date >= today. Server generates `order_number` and `batch_code`, sets status `pending`. Response `201`: `ProductionOrder`. Audit `order.created`.

#### `GET /production-orders/{id}`
Allowed roles: admin, dept_head (own dept), supervisor (assigned), plant_manager. Others 403 (worker only if assigned -> treat as 403 on this route per route access). Response: `ProductionOrder` with relations and `status_history`: `Array<{ status, at, by_name, note? }>` (derived from audit log, including `order.started` → `in_progress` when the first assignment is created). 404 if missing.

#### `POST /production-orders/{id}/status`
Allowed roles: admin, dept_head (own dept). Request: `{ "action": "complete" | "cancel", "reason"?: string }`. Validation: allowed transitions from `pending|in_progress` -> `completed|cancelled` (`cancelled` requires `reason` 5–500 chars; `completed` allowed only when at least one QC-passed/approved output exists and no open work in progress — server authority). Never allow edits from terminal states (409). Response: `ProductionOrder`. Audit `order.completed` / `order.cancelled` with reason.

#### `GET /production-orders/{id}/work-logs`
Allowed roles: same as order detail. Query: pagination + `status`. Response: paginated `WorkLog[]`.

#### `GET /production-orders/{id}/material-requests`
Allowed roles: same as order detail. Query: pagination + `status`. Response: paginated `MaterialRequest[]`.

#### `GET /production-orders/{id}/qc-inspections`
Allowed roles: same as order detail. Query: pagination + `result`. Response: paginated `QcInspection[]`.

#### `GET /production-orders/{id}/stock-movements`
Allowed roles: same as order detail. Query: pagination. Response: paginated `StockMovement[]` where reference_type in (`receiving`, `dispatch`, `material_request`) linked to the order's batch/requests.

#### Phase 2 mock-mode notes

- Mock order numbers use `PO-YYYY-NNNN` and batch codes use `<PREFIX>-<YYMM>-<NNN>` with the plant date (`Asia/Karachi`). Fabrication keeps the seeded `BTC` prefix to stay aligned with existing demo history; Assembly uses `ASM` and Packaging uses `PKG`.
- Mock `POST /production-orders` validates the same field rules as the contract and additionally requires an active SKU/line/supervisor from the selected department. Validation failures return `422 VALIDATION_ERROR` with `field_errors`.
- Mock `POST /production-orders/{id}/status` returns `409 CONFLICT` for terminal orders, when any `submitted` work log is awaiting review on completion, or when completion has no approved log units and no QC-passed units. Cancel reasons are trimmed to 5–500 characters and recorded in both the audit log and `status_history`.
- `completed_quantity` on order responses sums approved work-log units; if a log has QC inspections, only the latest inspection counts and only a `passed` result contributes its `passed_units`, and latest passed QC inspections not linked to an approved log also contribute. The mock seed includes an approved work log, passed QC inspection, and audit rows for completed order `503` so its detail history and nested tabs are coherent.

### Supervisor

#### `GET /lines/{id}/summary`
Allowed roles: supervisor (own line only; other line 403), admin, dept_head (own dept), plant_manager. Query: `date?` (default today). Response: `{ "workers_on_shift": number, "orders_in_progress": number, "pending_reviews": number, "open_issues": number, "target_vs_actual": { "target": number, "actual": number }, "review_queue_preview": WorkLog[] }` (up to 5 submitted logs on the line).

#### `GET /lines/{id}/team`
Allowed roles: supervisor (own line), admin, dept_head (own dept). Query: `date?`, `shift?`. Response: `{ "items": Array<{ user_id, full_name, role, shift, line_id, line_name, attendance_status: "present" | "clocked_in" | "absent" | "leave", clock_in: string | null, clock_out: string | null }> }`. Used by team and assignments pages.

#### `GET /assignments`
Allowed roles: supervisor (own line), admin, dept_head (own dept), plant_manager (read-only). Query: pagination, `line_id`, `status` (`assigned`|`done`|`cancelled`), `worker_id`, `production_order_id`, `sort`. Response: paginated `ProductionAssignment[]`.

#### `POST /assignments`
Allowed roles: supervisor (own line only), admin. Request: `{ "production_order_id": uuid, "worker_id": uuid, "unit_target": integer >= 1, "notes"?: string }`. Server derives line from worker/session. Validation: order belongs to line and is not terminal, worker active on line, `unit_target <= remaining order target` at server discretion (409 if exceeds), notes max 1000. When the first assignment is created for a pending order, the order status is set to `in_progress` and audit `order.started` is written. Response `201`: `ProductionAssignment`. Audit `assignment.created`.

#### `GET /work-logs`
Allowed roles: supervisor (own line; default queue `status=submitted` when provided), admin, qc_inspector (read-only approved logs queue through `/qc/queue`), plant_manager (read-only analytics). Query: pagination, `status` (`submitted`|`approved`|`rejected`), `line_id`, `worker_id`, `batch`, `date_from`, `date_to`, `search`, `sort`. Response: paginated `WorkLog[]`. Used by review queue.

#### `POST /work-logs/{id}/approve`
Allowed roles: supervisor (own line), admin. Request: none. Validation: log must be `submitted` (409 otherwise); supervisor cannot approve own log. Response: `WorkLog` with `status: approved`, reviewer set, approved units move into QC queue. Never optimistic in UI. Audit `work_log.approved`.

#### `POST /work-logs/{id}/reject`
Allowed roles: supervisor (own line), admin. Request: `{ "reason": string }` min 5 max 500 chars. Validation: log must be `submitted`; reason required. Response: `WorkLog` with `status: rejected`, `rejection_reason` set. Audit `work_log.rejected` (reason included). No bulk endpoint exists.

#### `GET /worker/tasks`
Allowed roles: worker (own only). Query: `status?` (`assigned`|`done`|`cancelled`), pagination. Response: paginated `ProductionAssignment[]` with order/sku/batch details. Server scopes to session user.

#### `PATCH /worker/tasks/{id}/complete`
Allowed roles: worker (own assignment only). Request: none. Validation: assignment belongs to caller and status `assigned` (409 otherwise); requires at least one submitted or approved work log for that assignment (409 "Submit your output first"). Response: `ProductionAssignment` with `status: done`, `completed_at` set. Audit `assignment.completed`.

#### `GET /worker/shift`
Allowed roles: worker (own only). Query: `date?` (default today). Response: `{ "work_date": string, "shift": "morning"|"evening"|"night"|null, "clocked_in": boolean, "clock_in": string | null, "clock_out": string | null, "elapsed_minutes": number, "line_name": string | null }`. Used on `/worker` and `/worker/hours`.

#### `POST /attendance/clock-in`
Allowed roles: worker. Request: none (server timestamp). Validation: no open attendance record exists for the user (409, regardless of date — supports night shifts). Response `201`: `AttendanceRecord`. Audit `attendance.clocked_in`.

#### `POST /attendance/clock-out`
Allowed roles: worker. Request: `{ "break_minutes"?: integer 0–480 }` default 0. Validation: open clock-in exists (found regardless of work_date for night shifts). Server sets clock_out, caps shift at 16 hours (stores 16h and adds note "Auto-capped at 16h; verify" if exceeded). Response: `AttendanceRecord`. Audit `attendance.clocked_out`.

#### `GET /attendance/me`
Allowed roles: worker (own only). Query: `date_from`, `date_to`, pagination, `sort`. Response: paginated `AttendanceRecord[]` plus `summary: { total_hours: number }` when requested — contract returns paginated items; client sums current page or requests `include_summary=true`. Define: optional `include_summary=true` response adds top-level `summary: { total_hours, total_break_minutes }`.

#### `POST /attendance/me/manual`
Allowed roles: worker. Request: `{ "work_date": "YYYY-MM-DD", "clock_in": ISO UTC, "clock_out": ISO UTC, "break_minutes": integer 0–480, "notes"?: string }`. Validation: clock_out > clock_in, duration-break > 0 and <= 24h, work_date within last 7 days and not in future, no overlapping record. Response `201`: `AttendanceRecord` (`source: manual`, pending supervisor visibility per org policy — server stores as manual). Audit `attendance.manual_logged`.

#### `GET /material-requests`
Allowed roles: supervisor (own line), inventory_manager (all), admin, dept_head (own dept), plant_manager (read-only). Query: pagination, `status` (`requested`|`approved`|`issued`|`rejected`), `production_order_id`, `date_from`, `date_to`, `sort`. Response: paginated `MaterialRequest[]`. Used by supervisor requests and inventory requests.

#### `POST /material-requests`
Allowed roles: supervisor (own line), admin. Request: `{ "production_order_id": uuid, "inventory_item_id": uuid, "quantity_requested": integer >= 1, "notes"?: string }`. Validation: order non-terminal and on caller's line; item is `raw_material`; quantity within integer bounds. Status `requested`. Response `201`: `MaterialRequest`. Audit `material_request.created`.

#### `GET /line-issues`
Allowed roles: supervisor (own line), dept_head (own department; `escalated=true` returns escalations), inventory_manager (material shortage issues read-only for context? not needed — exclude), admin, plant_manager (read-only all). Query: pagination, `status` (`open`|`resolved`), `severity`, `issue_type`, `line_id`, `escalated` (boolean), `department_id` (dept_head scoped), `date_from`, `date_to`, `sort`. Response: paginated `LineIssue[]`.

#### `POST /line-issues`
Allowed roles: supervisor (own line), admin. Request: `{ "production_order_id"?: uuid | null, "issue_type": "downtime"|"material_shortage", "severity": "low"|"medium"|"high"|"critical", "title"?: string (<=120), "notes": string (5–1000) }`. Line derived from caller; admin must send `line_id` (add optional `line_id` accepted only for admin). Response `201`: `LineIssue` with `status: open`. Audit `line_issue.created`.

#### `POST /line-issues/{id}/escalate`
Allowed roles: supervisor (own line only), admin. Request: `{ "note"?: string (<=300) }`. Validation: issue must be `open` and not already escalated (409 otherwise). Sets `escalated: true`, `escalated_at` (server timestamp), `escalation_note` (optional, max 300 chars). Response: `LineIssue`. Audit `line_issue.escalated`. Used by the supervisor Requests page escalate modal; dept_head sees escalated issues via `GET /line-issues?status=open&escalated=true`.

#### `POST /line-issues/{id}/resolve`
Allowed roles: supervisor (own line), dept_head (own dept), admin. Request: `{ "resolution_note": string }` 5–500 chars. Validation: issue open (409 if already resolved), resolution_note required. Response: `LineIssue` with `status: resolved`, `resolved_by`, `resolved_at`, `resolution_note`. Audit `line_issue.resolved`.

### Department head

#### `GET /departments/{id}/overview`
Allowed roles: dept_head (own department only; other department 403), admin. Query: `date?`, `date_from?`, `date_to?` (`YYYY-MM-DD`; `date` is shorthand for a single-day range; default range is the last 7 days ending today), `line_id?` (restrict to one production line in the department). Response: `{ "department": Department, "target_vs_actual": { "target": number, "actual": number }, "daily": Array<{ "date": "YYYY-MM-DD", "target": number, "actual": number }>, "qc_pass_rate": number | null, "attendance_summary": { "present": number, "total": number }, "efficiency_percent": number, "open_escalations": number, "material_usage": Array<{ "item_name": string, "quantity_used": number, "unit": string }> }`. Used by `/department` dashboard.

Daily `actual` is the sum of `units_completed` on approved work logs by `work_date`. Daily `target` spreads each non-cancelled order's `target_quantity` evenly across the window from its `created_at` date to its `due_date` (minimum one day) — the mock approximation of a daily plan; the backend may replace this with assignment-level `unit_target` data when available. `target_vs_actual` totals are the sums of the daily series. `qc_pass_rate` uses only the latest inspection per work log, filtered to `inspected_at` inside the range. `attendance_summary.present` counts active `worker`-role users in the department with any attendance record on the attendance date (clocked in or out); `total` counts active `worker`-role users only (department head, QC, inventory, and supervisor roles are excluded). `attendance_summary` is evaluated for `date` (default today), independent of the analytics range. `open_escalations` counts open issues with `escalated = true` on lines in this department. `material_usage` sums issued material requests created within the range.

#### `GET /departments/{id}/people`
Allowed roles: dept_head (own department only), admin. Query: `date?`, `shift?` (`morning`|`evening`|`night`). Response: `{ "items": Array<{ "user": User, "line": Production Line | null, "attendance_status": "present" | "clocked_in" | "absent" | "leave", "clock_in": string | null, "clock_out": string | null }> }`. `attendance_status` is computed by the shared helper: any record with `clock_out` → `present`; open record (`clock_in`, no `clock_out`) → `clocked_in`; no record → `absent`. Used by `/department/lines` people tab.

#### `PATCH /users/{id}/assignment`
Allowed roles: dept_head (own department only), admin. Request: `{ "line_id"?: uuid | null, "shift"?: "morning"|"evening"|"night" | null }`. Validation: target user must be worker in caller's department; line must be active and belong to department; shift must be valid enum; `line_id: null` unassigns the worker but is rejected with 409 when the worker has any open (`assigned`) production assignment; assigning to a different line is rejected with 409 when the worker has an open assignment on another line. Response: `User`. Audit `user.assignment_updated`. Used by `/department/lines` reassign modal.

### Worker output logs

#### `POST /work-logs`
Allowed roles: worker only (admin removed from worker self-service). Request: `{ "production_order_id": uuid, "sku_id": uuid, "batch_code": string, "units_completed": integer >= 1, "hours_worked": number > 0 <= 24, "work_date"?: "YYYY-MM-DD", "notes"?: string (<=1000) }`. Validation: batch/order must exist and be non-terminal and assigned to caller; sku matches order sku; `target_quantity` derived from assignment `unit_target` (not sent by client); `hours_worked` required and must not exceed net attendance hours for that work_date when an attendance record exists (409 otherwise); cumulative non-rejected units for the order must not exceed order target (409); `work_date` must be today or up to 3 days back, never in future; one non-rejected log per assignment per work_date (409 on duplicates). Server sets worker, line, status `submitted`, submitted_at. Response `201`: `WorkLog`. Audit `work_log.submitted`. UI prevents double submit while pending.

#### `GET /worker/submissions`
Allowed roles: worker (own only). Query: pagination, `status` (`submitted`|`approved`|`rejected`), `date_from`, `date_to`, `sort`. Response: paginated `WorkLog[]` including `rejection_reason` and `qc_result` (`passed`|`hold_for_rework`|`rejected`|null) so UI can show Pending Supervisor Review / QC Passed / Rejected. Server scopes to session user.

### Quality control

#### `GET /qc/summary`
Allowed roles: qc_inspector, admin, plant_manager (read-only). Query: `date?` (default today). Response: `{ "awaiting_inspection": number, "pass_rate_today": number | null, "defects_today": number, "inspected_today": number }` (`pass_rate_today` null when no inspections today). Counts only the latest inspection per work log. Used by `/qc`.

#### `GET /qc/queue`
Allowed roles: qc_inspector, admin, plant_manager (read-only). Query: pagination, `search` (batch/SKU), `sort`. Response: paginated `{ "items": Array<{ work_log_id, production_order_id, batch_code, sku_id, sku_name, worker_name, line_name, approved_units, approved_at, target_quantity, is_reinspection }>, ...pagination }` — supervisor-approved work logs eligible for inspection. Eligible means: no inspection exists OR the latest inspection is `hold_for_rework` (re-inspection allowed). `is_reinspection` is true when the latest inspection is `hold_for_rework`. Used by `/qc`.

#### `GET /qc/queue/{logId}`
Allowed roles: qc_inspector, admin. Response: `{ "work_log": WorkLog, "order": ProductionOrder, "sku": ProductSku, "already_inspected": boolean, "inspection"?: QcInspection, "is_reinspection": boolean }`. `already_inspected` is true when the latest inspection is not `hold_for_rework`. 404 if log missing, 409 if not approved/not eligible. Used by `/qc/inspect/[logId]`.

#### `POST /qc/inspections`
Allowed roles: qc_inspector, admin. Request: `{ "work_log_id": uuid, "passed_units": integer >= 0, "defective_units": integer >= 0, "defect_reason"?: "dimensional"|"surface_finish"|"assembly"|"material"|"packaging"|"other" (required when defective_units > 0), "defect_notes"?: string (<=500; required when defect_reason = "other"), "result": "passed"|"hold_for_rework"|"rejected", "confirm"?: boolean }`. Validation: `passed_units + defective_units === submitted_units` exactly (submitted_units = approved work log units), one inspection per work log unless latest is `hold_for_rework` (re-inspection allowed), enums only, result `passed` requires `passed_units >= 1` and defective units are allowed as scrap, result `rejected` requires `passed_units = 0` (terminal), defect_reason required if defective_units > 0, defect_notes min 5 when reason `other`. Server sets inspector from session, `inspected_at` UTC. Only the latest inspection per work log counts for queue, receiving, order completed quantity, and analytics. QC-passed units become available in inventory receiving queue. Response `201`: `QcInspection`. Audit `qc.inspected`. UI shows confirmation before saving; never optimistic.

#### `GET /qc/inspections`
Allowed roles: qc_inspector, admin, plant_manager, dept_head (own dept), supervisor (own line), inventory_manager (passed batches). Query: pagination, `date_from`, `date_to`, `batch`, `inspector_id`, `result` (`passed`|`hold_for_rework`|`rejected`), `sort`. Response: paginated `QcInspection[]` with relations including `is_latest` (false for a prior `hold_for_rework` superseded by a newer inspection on the same work log). Used by `/qc/history` (superseded rows are labelled) and order detail.

#### `GET /qc/defect-trend`
Allowed roles: qc_inspector, admin, plant_manager, dept_head (own dept), supervisor (own line). Query: `date_from`, `date_to`, `department_id?`, `line_id?`, `group_by` (`day`|`week`, default `day`). Response: `{ "items": Array<{ "date": "YYYY-MM-DD", "defective_units": integer, "inspected_units": integer, "defect_rate": number }> }` computed from only the latest inspection per work log. Used by QC, supervisor? (plant/department dashboards use `/analytics/defect-trend`; QC uses `/qc/defect-trend`).

#### `GET /qc/top-defects`
Allowed roles: qc_inspector, admin, plant_manager, dept_head (own dept). Query: `date_from`, `date_to`, `limit` (default 5, max 20). Response: `{ "items": Array<{ "defect_reason": string, "defective_units": integer, "inspection_count": integer }> }` sorted desc, computed from only the latest inspection per work log. Used by `/qc` and `/qc/history`.

### Inventory

#### `GET /inventory/summary`
Allowed roles: inventory_manager, admin, plant_manager (read-only). Query: `date?` (default today). Response: `{ "low_stock_items": number, "pending_material_requests": number, "finished_goods_received_today": integer, "dispatches_today": integer }`. Used by `/inventory` and `/plant`.

#### `GET /inventory/items`
Allowed roles: inventory_manager, admin, plant_manager (read-only), supervisor (read-only raw materials for requests). Query: pagination, `item_type` (`raw_material`|`finished_good`), `search`, `sku_id`, `low_stock` (boolean; true => `quantity_on_hand <= reorder_level`), `sort`, `order`. Response: paginated `InventoryItem[]` with SKU relations. Used by stock page, requests page (item picker), plant shortages.

#### `POST /inventory/items/{id}/receive`
Allowed roles: inventory_manager, admin. Request: `{ "quantity": integer >= 1, "reference"?: string (<=60), "notes"?: string (<=500) }`. Validation: item must be `raw_material` (finished goods go through receiving queue), quantity bounds. Server atomically increments `quantity_on_hand` and writes a `stock_movements` row (`in`, reference_type `receiving`? use `adjustment`/`receiving` — contract: `reference_type: "receiving"` with `reference_id: null` and notes recording supply reference). Response: `{ "item": InventoryItem, "movement": StockMovement }`. Audit `inventory.received_supply`. UI confirmation not required (not high-impact).

#### `GET /inventory/receiving-queue`
Allowed roles: inventory_manager, admin. Query: pagination, `search` (batch/SKU), `date_from`, `date_to`, `sort`. Response: paginated `{ "items": Array<{ qc_inspection_id, work_log_id, production_order_id, batch_code, sku_id, sku_name, passed_units, inspected_at, inspector_name }>, ...pagination }` of QC `passed` inspections with `received_into_stock = false` that are the latest inspection for their work log (superseded holds never appear). Used by `/inventory/requests`.

#### `POST /inventory/receiving`
Allowed roles: inventory_manager, admin. Request: `{ "qc_inspection_id": uuid, "quantity_received"?: integer >= 0, "location"?: string (<=80), "notes"?: string (<=500) }` (defaults to `passed_units`; must be `== passed_units` per contract unless partial receipt is explicitly allowed — contract: must equal `passed_units`). Validation: inspection exists, result `passed`, not already received (409), quantity equals passed_units. Server increments/creates finished-goods `inventory_items` row for the SKU, creates `stock_movements` (`in`, reference_type `receiving`, reference_id inspection id, batch_code), marks `received_into_stock = true`. Response `201`: `{ "item": InventoryItem, "movement": StockMovement }`. Audit `inventory.received_finished_goods`.

#### `GET /stock-movements`
Allowed roles: inventory_manager, admin, plant_manager (read-only). Query: pagination, `movement_type` (`in`|`out`), `inventory_item_id`, `date_from`, `date_to`, `search`, `sort` (`created_at` default desc). Response: paginated `StockMovement[]`. Used by `/inventory/ledger`.

#### `GET /dispatch-logs`
Allowed roles: inventory_manager, admin, plant_manager (read-only). Query: pagination, `date_from`, `date_to`, `search` (destination/reference/SKU), `sort`. Response: paginated `DispatchLog[]`. Used by `/inventory/ledger`.

#### `POST /dispatch-logs`
Allowed roles: inventory_manager, admin. Request: `{ "inventory_item_id": uuid, "quantity": integer >= 1, "destination": string (2–120), "reference"?: string (<=60), "notes"?: string (<=500), "dispatched_at"?: ISO UTC (default now) }`. Validation: item is finished good, `quantity <= quantity_on_hand` (409 `INSUFFICIENT_STOCK` otherwise). Server atomically decrements stock, writes `stock_movements` (`out`, reference_type `dispatch`, reference_id dispatch id) and `dispatch_logs` row. Response `201`: `DispatchLog`. Audit `dispatch.recorded`. UI confirms when quantity is large? not required; confirmation only for high-impact list actions.

#### `POST /material-requests/{id}/approve`
Allowed roles: inventory_manager, admin. Request: none. Validation: status must be `requested` (409 otherwise). Response: `MaterialRequest` with `status: approved`, `decided_by`. Audit `material_request.approved`.

#### `POST /material-requests/{id}/reject`
Allowed roles: inventory_manager, admin. Request: `{ "reason": string }` min 5 max 500. Validation: status `requested` or `approved` (409 if issued/rejected); reason required. Response: `MaterialRequest` with `status: rejected`, `rejection_reason`. Audit `material_request.rejected`.

#### `POST /material-requests/{id}/issue`
Allowed roles: inventory_manager, admin. Request: `{ "quantity_issued"?: integer >= 1 }` (defaults to `quantity_requested`; may be <= requested). Validation: status must be `approved` (409 otherwise); server checks stock (`quantity_on_hand >= quantity_issued`, else 409 `INSUFFICIENT_STOCK` and response message identifies item and available quantity); quantity_issued <= quantity_requested. Server atomically decrements raw material stock, creates `stock_movements` (`out`, reference_type `material_request`, reference_id request id), sets status `issued`. Response: `MaterialRequest`. Audit `material_request.issued`.

### Department

#### `GET /departments/{id}/overview`
Allowed roles: dept_head (own department only; others 403), admin. Query: `date?`, `date_from`, `date_to` (default last 7 days), `line_id?`. Response matches the canonical definition above: `{ "department", "target_vs_actual": { "target", "actual" }, "daily": [{ "date", "target", "actual" }], "qc_pass_rate", "attendance_summary": { "present", "total" }, "efficiency_percent", "open_escalations", "material_usage": [{ "item_name", "quantity_used", "unit" }] }`. Used by `/department`.

#### `GET /departments/{id}/people`
Allowed roles: dept_head (own department only), admin. Query: `date?`, `shift?`. Response: `{ "items": [{ "user", "line", "attendance_status", "clock_in", "clock_out" }] }` — matches the canonical definition above. Used by `/department/lines` for the people table.

#### `PATCH /users/{id}/assignment`
Allowed roles: dept_head (own department only), admin. Request: `{ "line_id"?: uuid | null, "shift"?: "morning"|"evening"|"night" | null }`. Validation: target user is a `worker` in caller's department; `line_id` must be an active line in the department or `null` (unassign); shift enum; 409 when the worker has an open assignment on another line (or any open assignment when unassigning). Response: `User` with relations. Audit `user.assignment_updated`. Used by `/department/lines` reassign modal.

### Analytics and reports

#### `GET /analytics/factory-overview`
Allowed roles: plant_manager, admin only (403 otherwise). Query: `date?` (`YYYY-MM-DD`, default today). Response:
```json
{
  "date": "YYYY-MM-DD",
  "orders": { "pending": 0, "in_progress": 0, "completed": 0, "cancelled": 0, "due_today": 0, "overdue": 0 },
  "production": { "target": 0, "actual": 0, "efficiency_percent": number | null },
  "quality": { "pass_rate": number | null, "defect_rate": number | null, "inspected_units": 0, "defective_units": 0 },
  "workforce": { "workers_present": 0, "workers_total": 0, "supervisors_on_shift": 0 },
  "inventory": { "low_stock_count": 0, "finished_goods_units": 0, "pending_material_requests": 0 },
  "departments": [
    { "id": "", "name": "", "target": 0, "actual": 0, "efficiency_percent": number | null, "pass_rate": number | null, "open_issues": 0 }
  ],
  "alerts": [
    { "kind": "overdue_orders" | "low_stock" | "critical_line_issues" | "qc_rework_backlog", "severity": "low" | "medium" | "high" | "critical", "count": 0, "message": "", "link": "/orders" }
  ]
}
```
All numbers are computed from the database: production target/actual reuse the same daily spread as `GET /departments/{id}/overview` summed across departments (department actuals reconcile to factory actual); quality uses only the latest inspection per work log on the date; workforce uses the shared attendance helper (present = record with clock_out or open clock_in). All `*_percent` and `*_rate` fields are fractions (0–1; `efficiency_percent` may exceed 1 when actual surpasses target) and `null` when the denominator is zero. Used by `/plant`.

#### `GET /analytics/target-vs-actual`
Allowed roles: plant_manager, admin only. Query: `date_from`, `date_to` (`YYYY-MM-DD`; default last 7 days), `department_id?`. Response: `{ "items": Array<{ "date": "YYYY-MM-DD", "target": number, "actual": number }> }` — daily series summed across departments (or the selected department). Used by `/plant`.

#### `GET /analytics/defect-trend`
Allowed roles: plant_manager, admin only. Query: `date_from`, `date_to` (default last 30 days), `department_id?`. Response: `{ "items": Array<{ "date": "YYYY-MM-DD", "defective_units": integer, "inspected_units": integer, "defect_rate": number | null }>, "top_defects": Array<{ "defect_reason": string, "defective_units": integer, "inspection_count": integer }> }` — latest inspection per work log only. Used by `/plant`.

#### `GET /analytics/material-usage`
Allowed roles: dept_head (own dept), plant_manager, admin. Query: `department_id?`, `date_from`, `date_to`. Response: `{ "items": Array<{ "inventory_item_id": uuid, "item_name": string, "unit": string, "quantity_issued": integer }> }`. Used by `/department`.

#### `GET /reports/factory`
Allowed roles: plant_manager, admin only (403 otherwise; CSV/print export is client-side and gated by the `reports.export` action). Query: `period` (`daily`|`weekly`|`monthly`, default `daily`), `date` (`YYYY-MM-DD` anchor inside the period, default today), `department_id?`. Response:
```json
{
  "period": "daily",
  "date_from": "YYYY-MM-DD",
  "date_to": "YYYY-MM-DD",
  "totals": { "target": 0, "actual": 0, "efficiency_percent": number | null, "pass_rate": number | null, "inspected_units": 0, "defective_units": 0, "defect_rate": number | null, "low_stock_items": 0 },
  "departments": [
    { "department_id": "", "department_name": "", "target": 0, "actual": 0, "efficiency_percent": number | null, "pass_rate": number | null, "inspected_units": 0, "defective_units": 0, "defect_rate": number | null }
  ],
  "breakdown": [
    { "period_start": "YYYY-MM-DD", "target": 0, "actual": 0, "efficiency_percent": number | null, "inspected_units": 0, "defective_units": 0, "defect_rate": number | null }
  ],
  "top_defects": [ { "defect_reason": "", "defective_units": 0, "inspection_count": 0 } ],
  "low_stock": [ "InventoryItemWithRelations (max 10)" ]
}
```
`daily` covers the anchor date, `weekly` the Monday–Sunday week containing it, `monthly` the calendar month. `breakdown` has one row per day/week/month bucket. All rate/percent fields are fractions (0–1; efficiency may exceed 1) and `null` when the denominator is zero (UI renders "—"). Used by `/plant/reports`.

## Mock adapter behavior (development only)

- **Activation**: enabled only when `NEXT_PUBLIC_USE_MOCKS=true` **and** `NODE_ENV !== "production"` (`frontend/src/lib/env.ts`). `frontend/next.config.ts` throws at build time if `NEXT_PUBLIC_USE_MOCKS=true` during a production build, so production never ships an active mock auth path or dev controls. Run locally with `NEXT_PUBLIC_USE_MOCKS=true npm run dev`; production builds must run without that flag.
- **Stateful store**: persisted in `localStorage` under `factoryos_mock_db_v1` with seeded factory data: 15 users (1 admin/CEO, 1 plant_manager, 2 dept_head, 2 supervisors, 1 qc_inspector, 1 inventory_manager, 6 active workers, 1 inactive former worker), 3 departments (Fabrication, Assembly, Packaging), 3 production lines, 5 SKUs, inventory items, 3 production orders (`BTC-2612-001`, `ASM-2612-001`, `BTC-2611-004`), assignments, work logs, material requests, line issues, attendance records, and audit logs. All seeded active accounts use the demo password `FactoryOS#2026`.
- **Mock auth**: login sets a dev-only signed cookie `factoryos_mock_session` (HMAC-signed token `{ sub, role, exp, mcp }` using Web Crypto; `SameSite=Lax`, `Path=/`, 8 hour max age, `Secure` on https) instead of the real `httpOnly` cookie because there is no server. This cookie is JS-readable by necessity; the exception is development-only and must not be carried into the real backend, which must issue the `httpOnly` `factoryos_session` cookie defined above. Middleware verifies the token signature and expiry; mock session checks also confirm the user is active, the role matches, and `must_change_password` matches the token's `mcp` claim. Logout, expiry, and reset clear or reissue the cookie.
- **Mock CSRF**: `/auth/csrf` returns an in-memory per-run token; the API client keeps it in memory, sends `X-CSRF-Token` on mutations, and retries once after `CSRF_INVALID`.
- **Mock dev controls**: the development-only "Dev: switch role / Reset demo data" control in the app shell calls these mock-only endpoints (not part of the real backend contract):
  - `GET /dev/mock/accounts` (public in mock mode): returns `{ accounts: Array<{ role, label, full_name, email, password }>, total_users }` with one active seeded account per role; powers the `/login` "Development demo accounts" disclosure and form autofill.
  - `POST /dev/mock/switch` (authenticated + CSRF): request `{ "role": RoleKey }`; reissues `factoryos_mock_session` for the first active seeded user of that role; response `{ "user": SessionUser }`; UI navigates to the role home.
  - `POST /dev/mock/reset` (authenticated + CSRF): clears and reseeds the localStorage store, reissues a session for the same active user when possible, and returns `{ "user": SessionUser }`; the UI reloads the page.
- **Mock auth implementation**: `/auth/login`, `/auth/session`, `/auth/logout`, `/auth/csrf`, and `/auth/change-password` mirror the real shapes, validation, generic login 401, `422 INVALID_CURRENT_PASSWORD`, forced-change flag flow, and `must_change_password` session refresh. Feature endpoints beyond Phase 1 are added to the mock adapter alongside their phases.
- **Future feature mocks**: as later phases land, the mock adapter will implement pagination, sorting, filtering, role scoping, validation, status transitions, and audit rows with the same error envelope as this contract. End-to-end state will carry across roles: order created by dept head -> visible to supervisor; worker submission -> supervisor review; approved log -> QC queue; QC-passed units -> inventory receiving; received stock -> Plant Manager and CEO overview totals.
