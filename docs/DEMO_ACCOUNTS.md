# FactoryOS Demo Accounts

The checked-in backend seed (`supabase/seed.sql`) and the development-only mock adapter (`NEXT_PUBLIC_USE_MOCKS=true`) use these same **15 active** demo accounts. All 15 accounts use the same demo password:

**Demo password: `FactoryOS#2026`**

> **Production warning:** `FactoryOS#2026` is a local demo password only. Rotate all demo credentials before any production or shared deployment: regenerate `supabase/seed.sql` with a strong `SEED_DEMO_PASSWORD` or change passwords, and supply production credentials through the deployment's secret mechanism. Production seed passwords are **never committed** to this repository and are not present in any frontend bundle. Admin-created and password-reset accounts receive a one-time temporary password that is shown once, is never stored in browser storage/history, and must be changed at first sign-in.

## Seeded accounts (15 total: 15 active)

| Role | Name | Work email | Status | Department / line / shift |
| --- | --- | --- | --- | --- |
| Admin / CEO | Ayesha Siddiqui | `ceo@factoryos.pk` | Active | — / — / — |
| Plant Manager | Tariq Mahmood | `plant.manager@factoryos.pk` | Active | — / — / — |
| Department Head | Fatima Noor | `fabrication.head@factoryos.pk` | Active | Fabrication / — / — |
| Department Head | Bilal Ahmed | `assembly.head@factoryos.pk` | Active | Assembly / — / — |
| Line Supervisor | Imran Qureshi | `supervisor.fab@factoryos.pk` | Active | Fabrication / Fabrication Line A / Morning |
| Line Supervisor | Sana Javed | `supervisor.asm@factoryos.pk` | Active | Assembly / Assembly Line A / Morning |
| QC Inspector | Nadia Hussain | `qc.inspector@factoryos.pk` | Active | — / — / — |
| Inventory Manager | Usman Ali | `inventory.manager@factoryos.pk` | Active | — / — / — |
| Worker | Rashid Mehmood | `worker.fab1@factoryos.pk` | Active | Fabrication / Fabrication Line A / Morning |
| Worker | Hassan Raza | `worker.fab2@factoryos.pk` | Active | Fabrication / Fabrication Line A / Evening |
| Worker | Zainab Iqbal | `worker.asm1@factoryos.pk` | Active | Assembly / Assembly Line A / Morning |
| Worker | Ali Hamza | `worker.asm2@factoryos.pk` | Active | Assembly / Assembly Line A / Evening |
| Worker | Mariam Shah | `worker.pkg1@factoryos.pk` | Active | Packaging / Packaging Line A / Morning |
| Worker | Danish Karim | `worker.pkg2@factoryos.pk` | Active | Packaging / Packaging Line A / Evening |
| Worker | Sohail Abbas | `worker.pkg3@factoryos.pk` | Active | Packaging / Packaging Line A / Morning |

Notes:

- All 15 seeded accounts are active and usable for demo login. Admins can deactivate/reactivate users from `/admin/users` with a reason (5–500 characters); those actions are audited.
- Role counts: 1 admin/CEO, 1 plant manager, 2 department heads, 2 supervisors, 1 QC inspector, 1 inventory manager, 7 workers = 15 seeded users.
- The seeded QC inspector and inventory manager serve the whole plant and intentionally have no department assigned (`department_id: null`); admin user editing does not require a department for either role.
- In mock mode the login page shows a development-only **Development demo accounts** disclosure with one active account per role and a **Use** button. It is hidden in production builds; it is not an authentication bypass and all accounts still require login.
- Resetting local mock state restores these accounts and passwords (`localStorage` key `factoryos_mock_db_v2`); re-running `supabase/seed.sql` restores them in PostgreSQL.

## Suggested demo flow

1. Sign in as `fabrication.head@factoryos.pk` (Department Head) to create a production order, or use an existing seeded order.
2. Sign in as `supervisor.fab@factoryos.pk` to assign a worker, review a submitted work log, and escalate/handle requests.
3. Sign in as `worker.fab1@factoryos.pk` to complete a task, clock hours, and submit output.
4. Sign in as `qc.inspector@factoryos.pk` to inspect the approved output.
5. Sign in as `inventory.manager@factoryos.pk` to receive the QC-passed finished goods and update stock.
6. Sign in as `plant.manager@factoryos.pk` for read-only factory overview and reports.
7. Sign in as `ceo@factoryos.pk` for admin overview, users, organization, and audit log.

## Screenshots to capture (handoff checklist)

Use realistic seeded/mock data and capture at 1440px desktop unless noted. See `docs/FRONTEND_HANDOFF.md` for route details and state notes.

- [ ] **Worker** — `/worker` dashboard showing shift/tasks summary; optionally `/worker/output` with submission history. Capture as `worker.fab1@factoryos.pk`.
- [ ] **QC or Inventory** — `/qc/inspect/[logId]` or `/qc/history` inspection state, and/or `/inventory/stock` or `/inventory/requests` with populated tables. Capture as `qc.inspector@factoryos.pk` or `inventory.manager@factoryos.pk`.
- [ ] **Department Head or Plant Manager** — `/department` or `/department/lines` with overview/lines tabs, and/or `/plant` "Today's Factory Overview" with charts and alerts. Capture as `fabrication.head@factoryos.pk` or `plant.manager@factoryos.pk`.
- [ ] **CEO / Admin** — `/admin` overview and `/admin/users` or `/admin/audit` (include the admin cross-role "Viewing as admin" banner on a cross-role page if captured). Capture as `ceo@factoryos.pk`.
- [ ] **At least 4 images total** across the roles above; add a mobile (360px) shot if useful for the handoff.
