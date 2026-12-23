# FactoryOS Frontend Handoff

This document is the frontend handoff for Phases 1–10. It covers the complete route surface, role access, page inventory, endpoint inventory cross-checked against [`docs/API_CONTRACT.md`](./API_CONTRACT.md), backend-enforced rules, environment/proxy/cookie/CSRF contracts, verification commands, build sizes, screenshots, and known gaps/decisions.

Stack: Next.js 15 App Router, React 19, TypeScript (strict, no `any`), Tailwind CSS 4, TanStack Query 5, React Hook Form + Zod, Recharts (lazy), Three.js/@react-three/fiber (lazy landing scene), Sonner toasts, lucide-react icons.

## Environment, proxy, cookies, and CSRF

| Variable | Where | Purpose |
| --- | --- | --- |
| `BACKEND_URL` | Server-only (never `NEXT_PUBLIC_*`) | Origin of the real backend API. Used by the Next.js `/api/:path*` rewrite and by middleware's server-side `GET /auth/session` check. Required for production builds when mocks are off. |
| `NEXT_PUBLIC_USE_MOCKS` | Build/client (development only) | Set to `true` for the stateful mock adapter. Ignored in production; a production build with `true` fails in `frontend/next.config.ts`. |

- **`/api` proxy**: `next.config.ts` rewrites `/api/:path*` to `${BACKEND_URL}/:path*`, so the browser only calls the first-party Next origin. All API requests use `credentials: "include"`. The real session cookie is first-party through this proxy. `src/lib/api.ts` is the only request entry point; typed service modules live in `src/services/*`.
- **Middleware**: `frontend/src/middleware.ts` guards every known app route from `src/lib/rbac.ts`. In real mode it forwards the incoming cookie to `${BACKEND_URL}/auth/session` with a 3-second timeout; network failure/timeout renders a 503 "Service temporarily unavailable" page rather than redirecting to login. Missing/invalid session redirects to `/login?next=<path+query>`. Authenticated users without route access redirect to `/forbidden`. `/dashboard` redirects to the role home. Forced password changes redirect to `/account?force=1` until cleared. Unknown paths fall through to the 404 page.
- **Real session cookie contract**: `factoryos_session` — `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, `Max-Age=28800` (8 hours, matching `SESSION_MAX_AGE_SECONDS`). No tokens are stored in `localStorage`, `sessionStorage`, or JS-readable cookies in real mode. The backend must derive actor id/role from the session and enforce strict CORS for the frontend origin.
- **CSRF**: `GET /auth/csrf` (and `GET /auth/session`) returns a token kept only in memory by `src/lib/api.ts`. Every `POST`/`PUT`/`PATCH`/`DELETE` sends `X-CSRF-Token`. Missing/invalid token returns `403 CSRF_INVALID`; the client refreshes the token and retries once, then surfaces the error. CSRF failures do not trigger the forbidden redirect.
- **Error behavior**: login `401` is always the generic `Invalid email or password` (no account enumeration; unknown email, wrong password, inactive account, and missing password all behave the same). Authenticated `401` elsewhere redirects to `/login?reason=expired` with the session-expired notice (the API layer also emits a toast before navigation). A non-CSRF `403` on `GET` redirects to `/forbidden`; on a mutation it shows a toast with the server message and stays on the page. Validation `422` maps `field_errors` inline and focuses the first invalid field where forms support it. `?next=` destinations are sanitized to same-origin paths and checked against role access; unsafe or forbidden targets fall back to the role home. `/login` supports `reason=expired` and `reason=forbidden` banners.
- **Mock mode**: active only when `NEXT_PUBLIC_USE_MOCKS=true` and `NODE_ENV !== "production"`. The mock session cookie is the development-only JS-readable `factoryos_mock_session` (HMAC-signed, same 8h max age); the stateful store uses `localStorage` key `factoryos_mock_db_v2` (mock passwords are stored only as a non-cryptographic digest for the dev adapter, never plaintext); CSRF is an in-memory per-run token; dev role switch/reset endpoints are `/dev/mock/switch` and `/dev/mock/reset`, and `/dev/mock/accounts` feeds the dev-only login disclosure. None of these are part of the real backend contract or production UI. Production builds fail with `NEXT_PUBLIC_USE_MOCKS=true`, and the production static bundle contains no `factoryos_mock_session` reference.
- **Image slots**: `/media/image-slots/[id]` is a local Next route handler (not proxied to `/api`) that serves drop-in PNGs from `frontend/public/images/slots/`; missing files return `204` so placeholders load without console 404s. See [`docs/IMAGE_SLOTS.md`](./IMAGE_SLOTS.md).
- **CSP/security headers**: `next.config.ts` sets `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and related headers. CSP is `default-src 'self'`; `img-src 'self' data: blob:`; `connect-src 'self'`; `frame-ancestors 'none'`; `object-src 'none'`. `script-src` includes `'self' 'unsafe-inline'` because the App Router emits inline bootstrap scripts without a nonce; this is a documented allowance, not a missing header. `'unsafe-eval'` is added only in development. Review a nonce/hash migration if the deployment requires strict script-src.

## Route × role matrix

Legend: ✓ = allowed, — = denied (redirects to `/forbidden` or login). `admin` has every authenticated route except worker self-service. `/dev/kit` exists only in development; production renders its `notFound()` Error 404 page once authenticated.

| Route | Purpose | Worker | Supervisor | QC Inspector | Inventory Manager | Dept Head | Plant Manager | Admin |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | Public landing page with lazy 3D factory scene and static fallback | public | public | public | public | public | public | public |
| `/login` | Sign in, generic errors, session-expired/forbidden banners, safe `?next=` | public | public | public | public | public | public | public |
| `/forbidden` | 403 state after denied route access | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/dashboard` | Redirects authenticated user to role home | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/account` | Profile, change password, forced first-login change | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/dev/kit` | Development-only UI/component showcase | dev only | dev only | dev only | dev only | dev only | dev only | dev only |
| `/orders` | Role-scoped production order list, filters, sorting, pagination | — | ✓ | — | — | ✓ | ✓ read-only | ✓ |
| `/orders/new` | Create production order (batch preview, validation) | — | — | — | — | ✓ | — | ✓ |
| `/orders/[id]` | Order detail, status history, work logs, requests, QC, stock; complete/cancel | — | ✓ read-only | — | — | ✓ | ✓ read-only | ✓ |
| `/supervisor` | Line supervisor dashboard, summary cards, review queue preview | — | ✓ | — | — | — | — | ✓ |
| `/supervisor/team` | Line team roster with shift filter and attendance states | — | ✓ | — | — | — | — | ✓ |
| `/supervisor/assignments` | Assign workers to orders and monitor assignment progress | — | ✓ | — | — | — | — | ✓ |
| `/supervisor/reviews` | Approve/reject submitted work logs with reason | — | ✓ | — | — | — | — | ✓ |
| `/supervisor/requests` | Material requests and line issues (create, resolve, escalate) | — | ✓ | — | — | — | — | ✓ |
| `/worker` | Worker dashboard: shift, assigned tasks, submissions | ✓ | — | — | — | — | — | — |
| `/worker/tasks` | Assigned tasks with status filter and mark-done | ✓ | — | — | — | — | — | — |
| `/worker/hours` | Clock in/out, break/manual log, attendance history | ✓ | — | — | — | — | — | — |
| `/worker/output` | Submit output against assigned orders; submission history | ✓ | — | — | — | — | — | — |
| `/qc` | QC dashboard: summary, defect trend, top defects, queue preview | — | — | ✓ | — | — | — | ✓ |
| `/qc/inspect/[logId]` | Inspect one queue item; passed/defective units, reason, result | — | — | ✓ | — | — | — | ✓ |
| `/qc/history` | QC inspection history with filters and pagination | — | — | ✓ | — | — | — | ✓ |
| `/inventory` | Inventory dashboard: low stock, pending requests, receiving queue | — | — | — | ✓ | — | — | ✓ |
| `/inventory/stock` | Raw-material and finished-goods stock tabs, search, low-stock filter, receive supply | — | — | — | ✓ | — | — | ✓ |
| `/inventory/requests` | Approve/reject/issue material requests; receive finished goods | — | — | — | ✓ | — | — | ✓ |
| `/inventory/ledger` | Stock movements and dispatch logs tabs; create dispatch | — | — | — | ✓ | — | — | ✓ |
| `/department` | Department head dashboard: target/actual, QC, attendance, issues, usage | — | — | — | — | ✓ | — | ✓ |
| `/department/lines` | Lines & People tabs: reassign workers, resolve escalated issues | — | — | — | — | ✓ | — | ✓ |
| `/plant` | Plant overview: 60s auto-refresh, charts, department performance, alerts | — | — | — | — | — | ✓ read-only | ✓ |
| `/plant/reports` | Daily/weekly/monthly reports, CSV export, lazy print/PDF view | — | — | — | — | — | ✓ | ✓ |
| `/admin` | Admin overview: users/access health, factory overview, latest audit, quick actions | — | — | — | — | — | — | ✓ |
| `/admin/users` | Create/edit users, role change confirm, deactivate/reactivate, reset password, drawer/activity | — | — | — | — | — | — | ✓ |
| `/admin/organization` | Departments, production lines, SKUs tabs with create/edit and reactivation | — | — | — | — | — | — | ✓ |
| `/admin/audit` | Audit log filters, sortable paginated table, redacted detail drawer, CSV export (max 5,000 rows) | — | — | — | — | — | — | ✓ |

Role homes: worker `/worker`, supervisor `/supervisor`, qc_inspector `/qc`, inventory_manager `/inventory`, dept_head `/department`, plant_manager `/plant`, admin `/admin`.

### Action-level write rules

Write/action buttons are hidden or disabled by `can(role, action)` in `src/lib/rbac.ts`; the backend/mock enforces the same rules. Key action matrix:

| Action group | Worker | Supervisor | QC | Inventory | Dept Head | Plant Mgr | Admin |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Orders view | — | ✓ | — | — | ✓ | ✓ | ✓ |
| Orders create/manage/cancel/complete | — | — | — | — | ✓ | — | ✓ |
| Assignments manage / work logs review | — | ✓ | — | — | — | — | ✓ |
| Worker task complete / output submit / attendance clock | ✓ | — | — | — | — | — | — |
| QC view/inspect | — | — | ✓ | — | — | — | ✓ |
| Inventory view | — | — | — | ✓ | — | ✓ (GET-only) | ✓ |
| Inventory receive/dispatch / material requests decide | — | — | — | ✓ | — | — | ✓ |
| Material requests create / line issues create | — | ✓ | — | — | — | — | ✓ |
| Line issues resolve | — | ✓ (own line) | — | — | ✓ (escalated/own dept) | — | ✓ |
| Line issues escalate | — | ✓ | — | — | — | — | ✓ |
| Department view / assignment update | — | — | — | — | ✓ | — | ✓ |
| Plant view / reports / export | — | — | — | — | — | ✓ | ✓ |
| Reports export | — | — | — | — | ✓ | ✓ | ✓ |
| Users manage / organization manage / audit view | — | — | — | — | — | — | ✓ |
| Account change password | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

Admin read/write access to cross-role areas shows a persistent **"Viewing as admin — this is a cross-role page."** banner outside `/admin`. The admin sidebar has an "Administration" group and "All areas · …" groups; there is intentionally no Worker group and no worker self-service routes/actions for admin.

## Page and feature inventory (polish summary)

- **Shared patterns**: `DataTable` (accessible captions, sortable headers, keyboard `onRowClick`, loading/empty/error states, mobile card layout), `Tabs` (ARIA `tablist`/`tab`/`tabpanel`, arrow-key navigation), `FilterBar`, `Modal`, `Drawer` (right side, native dialog focus containment plus an explicit document-level Tab trap, Esc close, focus return), `ConfirmDialog`, `Pagination`, `EmptyState`/`ErrorState`/skeletons, `StatusBadge`, `FormField`/`Input`/`Select`/`PasswordInput` with labels, inline errors, `aria-describedby`, disabled/loading submits, and first-error focus.
- **URL state**: list pages persist filters/search/sort/page in the URL via `src/hooks/useUrlParams.ts` (or equivalent route-local URL params), wrapped in `Suspense` with `PageSkeleton`; filter changes reset page to 1.
- **Four states**: list pages implement loading, empty (with next action/filters reset), error (retry), and populated states; charts/tables use matching skeletons.
- **Formatting**: shared helpers in `src/lib/format.ts` (`en-US` numbers/percentages, `Asia/Karachi` dates/times, `—` for missing values); `lib/utils.ts` delegates date formatting and `formatShift(null)` to `—`. No `date-fns` usage remains in `src/`.
- **React Query policy**: default `staleTime: 30s`, `retry: false`, `refetchOnWindowFocus: false`. Only overview pages auto-refresh every 60s (`useAdminSummary`, `useFactoryOverview` on `/plant` and `/admin`); `useWorkerShift` does not auto-refresh. Mutations are non-optimistic and invalidate the relevant workspace query keys.
- **Lazy loading**: landing 3D scene (`FactoryStage`/`FactoryScene`) is `dynamic(..., { ssr: false })` with a static/reduced-motion fallback; Recharts is lazy-loaded through `components/ui/Charts.tsx` → `ChartsImpl.tsx`; `/plant/reports` print/PDF view is dynamically imported on print and rendered print-only with screen content hidden (`print-hidden`).
- **Accessibility**: visible focus rings (`focus-ring`), logical tab order, Esc closes modals/drawers/menus, focus trap/return in modal/drawer/native dialogs (including an explicit Tab cycle for modal and drawer content), `aria-current` sidebar links, ARIA tabs/dialogs/tables/captions/toasts/live regions for async states, AA-targeted cream/ink palette, `prefers-reduced-motion` disables animations/transitions/smooth scrolling including landing 3D motion and chimney smoke, mobile sidebar drawer with focus trap, responsive layouts verified across 360/768/1440 with no page-level horizontal scrolling.
- **Landing**: cream palette, thin typography, glass cards, black pill buttons, lazy 3D scene with fallback, no real images (approved `ImageSlot` placeholders only).

## Endpoint inventory (cross-checked with `docs/API_CONTRACT.md` and `src/lib/endpoints.ts`)

All paths are under the same-origin `/api` proxy unless noted. "Allowed roles" includes `admin` implicitly for authenticated endpoints except worker self-service.

| Endpoint | Allowed roles | Used by |
| --- | --- | --- |
| `GET /auth/session` | any authenticated | middleware, app shell, `/account`, `/dashboard` |
| `POST /auth/login` | public | `/login` |
| `POST /auth/logout` | any authenticated | app shell user menu |
| `GET /auth/csrf` | public/authenticated | API client mutation retry |
| `POST /auth/change-password` | any authenticated | `/account` |
| `GET /departments` | all authenticated | order form, filters, admin organization, department pages |
| `POST /departments`, `PATCH /departments/{id}` | admin | `/admin/organization` departments tab |
| `GET /production-lines` | authenticated (dept_head/supervisor scoped to own department) | order form, filters, supervisor/department/admin pages |
| `POST /production-lines`, `PATCH /production-lines/{id}` | admin | `/admin/organization` production lines tab |
| `GET /skus` | all authenticated | order form, worker output, admin organization, inventory |
| `POST /skus`, `PATCH /skus/{id}` | admin | `/admin/organization` SKUs tab |
| `GET /users` | admin; dept_head (own dept); supervisor (own line workers); plant_manager (active display names) | admin users, order form supervisors, supervisor/team lookups |
| `POST /users` | admin | `/admin/users` create modal |
| `GET /users/{id}` | admin | admin user detail drawer |
| `PATCH /users/{id}` | admin | `/admin/users` edit modal |
| `POST /users/{id}/deactivate` | admin | `/admin/users` deactivate confirm |
| `POST /users/{id}/reactivate` | admin | `/admin/users` reactivate confirm |
| `POST /users/{id}/reset-password` | admin | `/admin/users` reset password confirm |
| `GET /users/{id}/activity` | admin | admin user drawer activity tab |
| `PATCH /users/{id}/assignment` | dept_head (own dept), admin | `/department/lines` reassign modal |
| `GET /admin/summary` | admin | `/admin` overview cards/role mix |
| `GET /audit-logs` | admin | `/admin/audit` table, export, `/admin` recent activity |
| `GET /production-orders` | admin, dept_head (own dept), supervisor (assigned/own line), plant_manager (read-only), worker (own assignments) | orders list, supervisor/dashboard pickers |
| `GET /production-orders/batch-preview` | admin, dept_head | `/orders/new` |
| `POST /production-orders` | admin, dept_head (own dept) | `/orders/new` |
| `GET /production-orders/{id}` | admin, dept_head (own dept), supervisor (assigned), plant_manager (read-only) | `/orders/[id]` |
| `POST /production-orders/{id}/status` | admin, dept_head (own dept) | `/orders/[id]` complete/cancel |
| `GET /production-orders/{id}/work-logs` | order viewers | `/orders/[id]` detail tab |
| `GET /production-orders/{id}/material-requests` | order viewers | `/orders/[id]` detail tab |
| `GET /production-orders/{id}/qc-inspections` | order viewers | `/orders/[id]` detail tab |
| `GET /production-orders/{id}/stock-movements` | order viewers | `/orders/[id]` detail tab |
| `GET /lines/{id}/summary` | supervisor (own line), dept_head (own dept), plant_manager, admin | `/supervisor` dashboard |
| `GET /lines/{id}/team` | supervisor (own line), dept_head (own dept), plant_manager, admin | `/supervisor/team`, assignment picker |
| `GET /assignments` | supervisor (own line), dept_head (own dept), plant_manager, admin | `/supervisor/assignments`, order detail |
| `POST /assignments` | supervisor (own line), admin | `/supervisor/assignments` |
| `GET /work-logs` | supervisor (own line), qc_inspector, dept_head, plant_manager, admin | `/supervisor/reviews`, supervisor dashboard, QC/order views |
| `POST /work-logs/{id}/approve`, `POST /work-logs/{id}/reject` | supervisor (own line), admin | `/supervisor/reviews` |
| `POST /work-logs` | worker (self) | `/worker/output` |
| `GET /worker/submissions` | worker (self) | `/worker`, `/worker/output` |
| `GET /worker/shift` | worker (self) | `/worker`, `/worker/hours` |
| `GET /worker/tasks`, `PATCH /worker/tasks/{id}/complete` | worker (self) | `/worker`, `/worker/tasks` |
| `POST /attendance/clock-in`, `POST /attendance/clock-out`, `GET /attendance/me`, `POST /attendance/me/manual` | worker (self) | `/worker`, `/worker/hours` |
| `GET /material-requests` | supervisor (own line), dept_head, plant_manager, inventory_manager, admin | supervisor requests, inventory requests, order detail |
| `POST /material-requests` | supervisor (own line), admin | supervisor requests |
| `POST /material-requests/{id}/approve`, `.../reject`, `.../issue` | inventory_manager, admin | `/inventory/requests` |
| `GET /line-issues` | supervisor (own line), dept_head (own dept), plant_manager, admin | supervisor requests, department lines, plant overview |
| `POST /line-issues` | supervisor (own line), admin | supervisor requests |
| `POST /line-issues/{id}/escalate` | supervisor (own line), admin | `/supervisor/requests` |
| `POST /line-issues/{id}/resolve` | supervisor (own line), dept_head (own dept), admin | `/supervisor/requests`, `/department/lines` |
| `GET /departments/{id}/overview`, `GET /departments/{id}/people` | dept_head (own dept), admin | `/department`, `/department/lines` |
| `GET /qc/summary`, `GET /qc/queue`, `GET /qc/queue/{logId}` | qc_inspector, plant_manager, admin | `/qc`, `/qc/inspect/[logId]`, plant overview |
| `POST /qc/inspections` | qc_inspector, admin | `/qc/inspect/[logId]` |
| `GET /qc/inspections` | qc_inspector, dept_head, supervisor, inventory_manager, plant_manager, admin | `/qc/history`, order detail |
| `GET /qc/defect-trend` | qc_inspector, dept_head, supervisor, plant_manager, admin | `/qc`, plant overview |
| `GET /qc/top-defects` | qc_inspector, dept_head, plant_manager, admin | `/qc`, plant overview |
| `GET /inventory/summary` | inventory_manager, plant_manager, admin | `/inventory`, plant overview |
| `GET /inventory/items` | inventory_manager, plant_manager, supervisor, admin | `/inventory/stock`, order forms |
| `POST /inventory/items/{id}/receive` | inventory_manager, admin | `/inventory/stock` receive supply |
| `GET /inventory/receiving-queue` | inventory_manager, admin | `/inventory`, `/inventory/requests` |
| `POST /inventory/receiving` | inventory_manager, admin | `/inventory/requests` receive finished goods |
| `GET /stock-movements` | inventory_manager, plant_manager, admin | `/inventory/ledger`, order detail |
| `GET /dispatch-logs` | inventory_manager, plant_manager, admin | `/inventory/ledger` |
| `POST /dispatch-logs` | inventory_manager, admin | `/inventory/ledger` |
| `GET /analytics/factory-overview`, `GET /analytics/target-vs-actual`, `GET /analytics/defect-trend` | plant_manager, admin | `/plant`, `/admin` |
| `GET /analytics/material-usage` | dept_head (own dept), plant_manager, admin | department dashboard (backend-only endpoint; not in mock) |
| `GET /reports/factory` | plant_manager, admin | `/plant/reports` |
| `GET /dev/mock/accounts`, `POST /dev/mock/switch`, `POST /dev/mock/reset` | mock-only, development only (not real backend contract) | login demo disclosure, dev controls |
| `HEAD/GET /media/image-slots/[id]` | public local Next route handler (not `/api`) | image slot placeholders/drop-in PNGs |

Cross-check status: every service in `src/services/*` calls an endpoint listed above; every endpoint above is documented in `docs/API_CONTRACT.md` with its request/response/validation details (mock-only dev controls are explicitly excluded from the backend contract).

## Backend-enforced rules checklist

The development mock adapter implements parity for these rules and returns the documented `401/403/409/422` envelopes. The real backend must enforce all of them — check each item during backend integration; none are considered satisfied by frontend hiding alone.

- [ ] Server derives actor id/role from the session; request bodies never accept `actor_id` or caller role; every endpoint enforces its allowed roles and row scoping (department/line/self) regardless of query params.
- [ ] `admin` can call every authenticated route except worker self-service (`/worker/*` routes and worker-only actions); admin cross-role pages show the viewing-as-admin banner; admin UI has no Worker sidebar group.
- [ ] Real auth issues `factoryos_session` as `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 8h max age; logout clears it; no tokens in browser storage or JS-readable cookies; strict CORS for the frontend origin; login rate limiting returns `429 RATE_LIMITED` (not yet implemented in mock).
- [ ] CSRF token validation on all mutations with `403 CSRF_INVALID`; one-time retry supported by client; login/session/change-password enforce password/email validation and generic login `401` without account enumeration.
- [ ] `must_change_password=true` accounts can only access `/account` until password change succeeds; changing password verifies current password, rejects unchanged/weak passwords, clears the flag, refreshes the session, and invalidates other sessions.
- [ ] User list/detail/create/update validation: unique lowercased email (`409` with `field_errors.email`), password never accepted/returned in user update/list/detail; `department_id` is required for `dept_head`, `supervisor`, and `worker`, while `qc_inspector` and `inventory_manager` serve the whole plant with `department_id: null` (as do `admin` and `plant_manager`); `line_id` required for supervisor/worker; `shift` required for worker/supervisor; active department/line references; line belongs to department; supervisor active in same department; role/department changes blocked (`409`) for self-role change, last active admin demotion, or open assignments/submitted work logs.
- [ ] Create user generates a temporary password server-side, returns it only in the create response, sets `must_change_password=true`, and audits `user.created` without the password. Reset password returns a new temporary password once, sets the flag, and audits `user.password_reset` without secrets. No password/hash/token is ever in audit details, list responses, query cache, URL, or browser storage.
- [ ] Deactivate/reactivate require a reason (5–500 chars), block (`409`) self-deactivation, already-inactive/reactivated conflicts, last active admin deactivation, open assignments, open clock-ins, and active supervised lines for deactivation; audit `user.deactivated`/`user.reactivated`; inactive accounts cannot log in.
- [ ] Organization rules: department/line/SKU codes are uppercase `[A-Z0-9]+(?:-[A-Z0-9]+)*`, 2–24 chars, unique (409 on duplicate); names 2–100 chars; head must be an active `dept_head`; line supervisor must be an active `supervisor` in the same department; deactivating a department blocks while it has active users, active lines, or open orders; deactivating a line blocks while it has open assignments or open orders; deactivating a SKU blocks while it has open orders; all create/update/deactivation actions audited. `include_inactive` list queries work.
- [ ] Production order/status rules: server-generated order number/batch code; SKU/line/supervisor belong to department and scope; complete only when QC-passed/approved output exists and no open work blocks; cancel requires 5–500 char reason; terminal statuses immutable (409); audit `order.created`/`order.started`/`order.completed`/`order.cancelled`.
- [ ] Supervisor/worker/assignment rules: line scoping; self-only worker data/clock/submissions; worker task ownership; assignment target/line validation; open-assignment conflicts (409); review approve/reject non-optimistic with rejection reason validation; material request stock/role guards; line issue resolve/escalate role/line/state rules; audit entries.
- [ ] QC rules: exact `passed_units + defective_units === submitted_units`, result consistency, defect reason/notes rules, latest inspection wins, hold-for-rework re-inspection only for latest inspection, single inspection per log, QC-passed stock receipt guard, audit.
- [ ] Inventory rules: immutable stock ledger; supply/finished-goods receipt validation; move material request state only from allowed states and by inventory manager/admin; insufficient stock guards; QC-passed guard for finished goods receiving; dispatch stock decrement; audit entries.
- [ ] Department/plant/analytics/report rules: department scoping, target/actual spread and latest-inspection quality aggregation, shared attendance helper, efficiency/pass-rate fractions or `null` when denominator zero, report period bucketing, CSV formula-injection protection, no cross-role writes for plant manager (GET-only inventory).
- [ ] Audit rules: all mutations write an audit row; audit list requires admin; filters `actor_id`, `actor_role`, `action` (prefix), `table_name`, `date_from`, `date_to`, `search`; date validation and ordering; `details` recursively redacted for password/token/secret/csrf/authorization/cookie/api-key keys before response; UI defensively redacts again; audit export uses paginated requests in 100-row pages, stops at 5,000 rows, reports truncation; no `dangerouslySetInnerHTML`.
- [ ] HTTP/error conventions: paginated envelope (`page`, `page_size` max 100, `total`, `total_pages`), stable error envelope with field errors, 401/403/409/422 codes, `Asia/Karachi` plant timezone for date-only filters and display helpers, UTF-8/CSV encoding.

## Verification commands and results

Run from `frontend/`:

```bash
# Format (writes src)
npm run format

# Lint (ESLint clean, no warnings)
npm run lint

# Type check
npx tsc --noEmit

# Production build — mocks OFF, backend URL set (required in production)
BACKEND_URL=https://api.example.com NEXT_PUBLIC_USE_MOCKS=false npm run build

# Development build with the mock adapter
NEXT_PUBLIC_USE_MOCKS=true npm run dev
```

Mock-enabled production build must fail:

```bash
NEXT_PUBLIC_USE_MOCKS=true BACKEND_URL=https://api.example.com npm run build
# Expected: Error: NEXT_PUBLIC_USE_MOCKS=true is not allowed in a production build.
```

Mock-leak check on the production build:

```bash
grep -rl "factoryos_mock_session" .next/static || echo clean
# Expected output: clean
```

Production hardening checks performed in this pass:

- `npm run format && npm run lint && npx tsc --noEmit` passed after the final source edits.
- `BACKEND_URL=http://localhost:4000 NEXT_PUBLIC_USE_MOCKS=false npm run build` succeeded (35 routes, shared first-load JS 103 kB, largest first-load `/admin/users` at 196 kB, no route over ~250 kB).
- `NEXT_PUBLIC_USE_MOCKS=true BACKEND_URL=http://localhost:4000 npm run build` failed with exit code 1 and `Error: NEXT_PUBLIC_USE_MOCKS=true is not allowed in a production build.`
- `grep -rl "factoryos_mock_session" .next/static || echo clean` printed `clean`.
- Production runtime check (`npx next start` with mocks off and a stub `/auth/session` backend): an authenticated `GET /dev/kit` rendered the Error 404 page (`NEXT_HTTP_ERROR_FALLBACK;404`) with no dev controls; the streamed shell reported HTTP 200 because the app loading boundary had already flushed. Production `/login` HTML contained zero occurrences of `Development demo accounts`, `Dev: switch role`, and `Reset demo data`; production `/admin` HTML contained zero occurrences of those three labels plus `factoryos_mock_session` and `/dev/kit`. Gated dev strings remain in two production static chunks (`app/(app)/layout-*.js` and `app/(auth)/login/page-*.js`), but the controls are not rendered when `IS_MOCK_MODE` is false.
- CSP and security headers remain configured in `frontend/next.config.ts` and were observed on the production `/login` response (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`); the `script-src 'unsafe-inline'` allowance is documented above.
- No real images were added; `frontend/public/images/slots/` contains only `.gitkeep`. Approved image slots and drop-in names are documented in [`docs/IMAGE_SLOTS.md`](./IMAGE_SLOTS.md).
- Source sweeps found no `console.*`, `TODO`/`FIXME`, `dangerouslySetInnerHTML`, TypeScript `any`, hardcoded API URLs, or secrets in `src/`. `localStorage` appears only in the development mock store and a mock password-digest comment; hardcoded URLs are limited to the SVG namespace, the `http://factoryos.local` URL-parser base, and middleware's `http://localhost:4000` development default. `/dev/kit` and mock controls are development-only.
- `date-fns` was removed from `frontend/package.json` and `frontend/package-lock.json`; source formatting uses `Intl` helpers in `src/lib/format.ts`.

### Final browser verification (development mock mode, Turbopack)

- **Route × role × viewport pass**: all seven roles were checked in a browser at 360, 768, and 1440 px — worker 15 routes, supervisor 21, QC 12 (including `/qc/inspect/[logId]`), inventory 15, department head 15, plant manager 15 (including seeded order detail `/orders/00000000-0000-4000-8000-000000000502`), and admin 72 (admin routes plus cross-role routes). There were zero page-level horizontal overflows, zero clipped tables, and zero console/page errors. Unauthorized routes redirected to `/forbidden` (for example worker `/admin`); admin `/worker` redirected to `/forbidden`; the "Viewing as admin" banner appeared on `/supervisor` and was absent on `/admin`; the admin sidebar had no Worker group.
- **Visible write-button audit**: worker, QC, plant manager, department head, and supervisor pages were checked for visible unauthorized action buttons (hidden modal buttons excluded). Results were clean: plant order detail showed only navigation/tabs, supervisor assignments showed only "New assignment" among write labels, and no role saw admin links.
- **Full lifecycle final rerun on a fresh `factoryos_mock_db_v2` seed**: department head created `PO-2026-0005` (`9ac9de07-8e8c-4ef9-9a3b-cffce4cda1f8`, batch `BTC-2612-002`, target 40); supervisor assigned Rashid Mehmood 40 units; worker submitted 40 units / 5 hours and marked the task done; supervisor approved the work log; QC inspected the resulting log (passed 40 / defective 0); inventory received the batch into `Finished Goods Store A`; `Steel Frame 1200mm` finished stock changed 24 → 64 pcs; admin audit showed Order created, Assignment created, Work log submitted, Assignment completed, Work log approved, QC inspected, and Finished goods received.
- **Auth/account flows**: generic login error (`Invalid email or password`) was identical for unknown email and wrong password, with no toast; approved `?next=/worker/tasks?status=done` was preserved, while `/admin/users` and external `https://evil.example/` fell back to `/worker`; temporary-password login redirected to `/account?force=1`, guarded navigation to `/worker` returned to `/account?force=1`, wrong current password showed inline `Current password is incorrect` with focus on `#current_password` and no toast, and successful change redirected to `/worker` with a toast; invalidating the mock cookie and refreshing `/admin/users` redirected to `/login?reason=expired` with the session-expired notice.
- **Admin user flows**: duplicate email `409` showed inline `Email is already in use`, focused `#admin-user-email`, kept the dialog open, and toasted; creation showed the temporary password once and the plaintext was absent from `factoryos_mock_db_v2` and absent from the DOM after closing; reset password confirmed, showed the new temporary password once, and it was absent from storage; role change confirmed and succeeded; deactivate/reactivate with reason confirmed and toasted; deactivating Rashid was blocked with the open-assignment blocker toast; self-deactivation was blocked with `You cannot deactivate your own account.`; seeded QC and Inventory accounts edited without a Department field or validation error (`User updated`), and creating a new QC user succeeded without a department.
- **Seed/schema cleanup**: the dev login disclosure reported `Development demo accounts (15 seeded users)` and the added active worker `worker.pkg3@factoryos.pk` logged in successfully; the seed now has 15 active accounts including 7 workers, replacing the previous inactive worker seed with a seventh active worker.
- **Organization flows**: create/edit/deactivate worked for departments, production lines, and SKUs; `409` blockers were verified for Fabrication department, Fabrication Line A, and `SKU-FR-1200`. Browser testing caught and fixed mock dispatch for `PATCH /production-lines/:id` and `PATCH /skus/:id`; both edits/deactivations were re-verified afterward.
- **Audit flows**: filtering by action updated the URL (`?action=user.password_reset`) and table; the detail drawer showed only redacted payload fields (`full_name`, `email`) with no secret/temp password; filtered CSV export downloaded `factoryos-audit-2026-12-23.csv` with UTF-8 BOM, header, and only the matching row.
- **Accessibility/UI checks**: mobile sidebar opened with `aria-expanded=true`, kept 15 Tab presses inside the drawer, and Esc closed it and returned focus to `Open navigation menu`; the Add user modal kept focus inside through the full Tab cycle (after adding the explicit trap) and Esc closed it and returned focus to `Add user`; reduced-motion landing emulation reported `matchMedia` true, rendered one 637×640 canvas, showed computed transitions/animations at `1e-05s`, and logged zero console errors; the lazy `/plant/reports` print/PDF view called a stubbed `window.print()` and rendered print-only DOM; the QC chart rendered without errors. The modal focus trap fix was verified after the browser pass.
- **Not browser-simulated (code-reviewed only)**: mutation `403` toast vs. `GET` redirect behavior (mock UI role guards prevent an unauthorized UI mutation; route-level 403 redirects were browser-verified); `CSRF_INVALID` one-time retry (mock CSRF is an in-memory per-run token; no browser test forced a mismatch); role-change `409` blockers (deactivation blockers were browser-tested, role-change guard was inspected in mock/backend rules); audit 5,000-row export cap (implementation inspected; filtered CSV export was exercised, but not with more than 5,000 rows); real-backend middleware 503 timeout path (stub backend only served the authenticated `/dev/kit` check).

### Production route sizes (mocks off, `BACKEND_URL` set)

Recorded from the final `next build` in this pass. First-load JS budget note: no route exceeded the ~250 kB threshold; the largest first-load route is `/admin/users` at 196 kB. The `/media/image-slots/[id]` route and middleware are server/shared runtime code, not page first-load JS. `/_not-found` is the prerendered 404 shell. `/login`, `/orders/[id]`, `/qc/inspect/[logId]`, and `/media/image-slots/[id]` are dynamic server-rendered routes; the rest are prerendered static routes.

| Route | Route size | First-load JS |
| --- | ---: | ---: |
| `/` | 6.91 kB | 122 kB |
| `/_not-found` | 144 B | 103 kB |
| `/account` | 5.29 kB | 188 kB |
| `/admin` | 4.26 kB | 155 kB |
| `/admin/audit` | 11.7 kB | 147 kB |
| `/admin/organization` | 6.56 kB | 195 kB |
| `/admin/users` | 8.02 kB | 196 kB |
| `/dashboard` | 5.86 kB | 128 kB |
| `/department` | 11.1 kB | 150 kB |
| `/department/lines` | 8.15 kB | 191 kB |
| `/dev/kit` | 12.5 kB | 141 kB |
| `/forbidden` | 2.67 kB | 118 kB |
| `/icon.svg` | 0 B | 0 B |
| `/inventory` | 2.49 kB | 145 kB |
| `/inventory/ledger` | 8.37 kB | 187 kB |
| `/inventory/requests` | 8.84 kB | 188 kB |
| `/inventory/stock` | 7.08 kB | 186 kB |
| `/login` | 5.62 kB | 188 kB |
| `/media/image-slots/[id]` | 144 B | 103 kB |
| `/orders` | 4.43 kB | 152 kB |
| `/orders/[id]` | 13.2 kB | 178 kB |
| `/orders/new` | 12.8 kB | 187 kB |
| `/plant` | 4.12 kB | 155 kB |
| `/plant/reports` | 9.11 kB | 149 kB |
| `/qc` | 4.14 kB | 147 kB |
| `/qc/history` | 5.03 kB | 145 kB |
| `/qc/inspect/[logId]` | 11.9 kB | 173 kB |
| `/supervisor` | 9.49 kB | 148 kB |
| `/supervisor/assignments` | 7.5 kB | 187 kB |
| `/supervisor/requests` | 9.65 kB | 189 kB |
| `/supervisor/reviews` | 8.39 kB | 187 kB |
| `/supervisor/team` | 3.37 kB | 143 kB |
| `/worker` | 9.2 kB | 148 kB |
| `/worker/hours` | 7.54 kB | 187 kB |
| `/worker/output` | 8.11 kB | 187 kB |
| `/worker/tasks` | 5.46 kB | 145 kB |
| Shared first-load JS | — | 103 kB |
| Middleware | — | 35.2 kB (server runtime) |

## Screenshots to capture

Capture at 1440px desktop unless noted; use seeded mock data and the demo accounts in [`docs/DEMO_ACCOUNTS.md`](./DEMO_ACCOUNTS.md). At least four role images are required for the handoff.

- [ ] **Worker** — `/worker` dashboard (shift summary, assigned tasks, submissions) as `worker.fab1@factoryos.pk`; optionally `/worker/output`.
- [ ] **QC or Inventory** — `/qc/inspect/[logId]` inspection form or `/qc/history` populated table as `qc.inspector@factoryos.pk`; and/or `/inventory/stock` or `/inventory/requests` as `inventory.manager@factoryos.pk`.
- [ ] **Department Head or Plant Manager** — `/department` or `/department/lines` as `fabrication.head@factoryos.pk`, and/or `/plant` overview with charts/alerts as `plant.manager@factoryos.pk`.
- [ ] **CEO / Admin** — `/admin` overview and `/admin/users` or `/admin/audit` as `ceo@factoryos.pk`; include the "Viewing as admin" banner when capturing a cross-role page such as `/supervisor`.
- [ ] Optional: 360px mobile view of a list page with filters/table cards and the mobile sidebar drawer.

## Known gaps, decisions, and backend follow-ups

- **Real backend now exists**: `backend/` implements the contract against PostgreSQL (`supabase/schema.sql` + generated `seed.sql`). Verified locally with `scripts/smoke.ts` (42/42), `scripts/rbac-matrix.ts` (283/283), and a full real-mode frontend page walk (every role's primary routes against live Postgres via the `/api` proxy, zero console errors). Remaining: Vercel deployment, Supabase provisioning.
- **Seed parity**: the mock seed has 15 active accounts (1 admin, 1 plant manager, 2 department heads, 2 supervisors, 1 QC inspector, 1 inventory manager, and 7 workers); all 15 can log in with the demo password. Seeded QC/inventory accounts intentionally have `department_id: null` because both roles serve the whole plant; `/admin/users` now treats department as required only for `dept_head`, `supervisor`, and `worker`, so editing the QC or inventory account no longer forces a department. Seeded line-scoped supervisor/worker data is otherwise complete. Seeded admin summary includes failure counters and audit history; login rate limiting (`429`) is documented but not implemented in the mock.
- **Mock state reset**: mock state and failed-login counters live in browser `localStorage`/module state; reset via the development sidebar control restores seed data. This is not production auth/session behavior.
- **Admin mutations and temp passwords**: admin create/reset mutations return a temporary password only once; hooks use `gcTime: 0` and `.reset()` after consumption, and the temporary plaintext password is held only in component state for the dialog. It is never placed in the query cache, URL, audit details, browser history, or plaintext browser storage. The development mock adapter stores only a non-cryptographic digest in `factoryos_mock_db_v2` (verified absent of the temp plaintext); the real backend must use adaptive hashing and keep digests server-side. If dialog/copy is lost, an admin must reset again.
- **Audit export cap**: `/admin/audit` exports the current filtered/sorted view by requesting 100-row pages until 5,000 rows or the end, with UI notices for truncation; no separate backend export endpoint is required. CSV cells protect against formula injection and include UTF-8 BOM.
- **Image slot runtime route**: drop-in PNGs are served by a local Node route reading `frontend/public/images/slots/`. This avoids `/api` proxy rewriting and 404 console noise. If the deployment uses a read-only/immutable filesystem or edge runtime for route handlers, place final images before build (or replace the route with static public serving) — no code change is needed for the documented drop-in path in a normal Next server deployment.
- **CSP `'unsafe-inline'`**: `script-src` allows inline scripts for Next.js App Router bootstrap without a nonce. Keep the header; revisit with a nonce-based CSP if required by security review.
- **Redirect/session boundary**: middleware's real-mode backend session check uses a 3-second timeout and returns 503 on unavailability; the backend should keep `/auth/session` fast and idempotent. Forced-password redirects are enforced by middleware from the session flag; backend endpoints must still reject other operations while `must_change_password` is true.
- **Demo login disclosure**: `/login` shows development demo accounts only when `IS_MOCK_MODE` is true; production builds omit the UI (even though dev strings may exist in a gated chunk) and the production mock cookie/reference is absent from `.next/static`. Remove mock code paths from production completely if a strict zero-dev-string bundle audit is required.
- **Browser verification**: mock-mode pass covered all seven roles at 360/768/1440 plus the full lifecycle (recorded above). Real-backend mode (`NEXT_PUBLIC_USE_MOCKS=false`, `BACKEND_URL` → local Express + Postgres): every role's primary pages walked — worker, supervisor, QC, inventory, dept_head, plant_manager (read-only confirmed), admin — all rendering live data with zero console errors. `/department` as admin shows the designed "no department data" empty state (admin has `department_id: null`, same as mock mode). Still unrun in real mode: mutation 403 toast vs GET redirect, CSRF retry, role-change 409 blockers, >5,000-row audit cap, and the middleware 503 path against an unreachable backend.
