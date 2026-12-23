-- FactoryOS PostgreSQL schema (Supabase compatible)
-- Run this file once in the Supabase SQL editor before seed.sql.
-- All tables use deny-all Row Level Security with no policies; only the backend
-- server (via DATABASE_URL) accesses data. The browser never talks to Supabase.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- DEV ONLY: uncomment this block to reset a development/staging database.
-- NEVER run this block against production data.
-- ============================================================================
-- DROP TABLE IF EXISTS
--   audit_logs, login_attempts, sessions, stock_movements, dispatch_logs,
--   line_issues, material_requests, attendance_records, production_assignments,
--   work_and_output_logs, qc_inspections, production_orders, inventory_items,
--   products_skus, users, production_lines, departments CASCADE;
-- DROP FUNCTION IF EXISTS set_updated_at() CASCADE;
-- DROP FUNCTION IF EXISTS prevent_immutable_change() CASCADE;
-- ============================================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION prevent_immutable_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only/immutable; % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '55000';
END;
$$;

-- Organizations --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  code text NOT NULL UNIQUE CHECK (
    char_length(code) BETWEEN 2 AND 24
    AND code = upper(code)
    AND code ~ '^[A-Z0-9]+(?:-[A-Z0-9]+)*$'
  ),
  head_user_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS production_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  code text NOT NULL UNIQUE CHECK (
    char_length(code) BETWEEN 2 AND 24
    AND code = upper(code)
    AND code ~ '^[A-Z0-9]+(?:-[A-Z0-9]+)*$'
  ),
  shift_pattern text NOT NULL CHECK (shift_pattern IN ('single', 'double', 'triple')),
  supervisor_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (
    char_length(email) <= 254
    AND email = lower(btrim(email))
    AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  password_hash text NOT NULL CHECK (char_length(password_hash) > 0),
  role text NOT NULL CHECK (role IN (
    'worker', 'supervisor', 'qc_inspector', 'inventory_manager',
    'dept_head', 'plant_manager', 'admin'
  )),
  department_id uuid REFERENCES departments(id) ON DELETE RESTRICT,
  line_id uuid REFERENCES production_lines(id) ON DELETE RESTRICT,
  supervisor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  shift text CHECK (shift IN ('morning', 'evening', 'night')),
  is_active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_role_scope_check CHECK (
    (role IN ('dept_head', 'supervisor', 'worker') AND department_id IS NOT NULL)
    OR (role IN ('qc_inspector', 'inventory_manager', 'plant_manager', 'admin') AND department_id IS NULL)
  ),
  CONSTRAINT users_role_line_shift_check CHECK (
    (role IN ('supervisor', 'worker') AND line_id IS NOT NULL AND shift IS NOT NULL)
    OR (role = 'dept_head' AND line_id IS NULL AND shift IS NULL)
    OR (role IN ('qc_inspector', 'inventory_manager', 'plant_manager', 'admin') AND line_id IS NULL AND shift IS NULL)
  ),
  CONSTRAINT users_supervisor_scope_check CHECK (
    supervisor_id IS NULL OR role = 'worker'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));

-- Circular department head and line supervisor foreign keys are added after users exists.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'departments_head_user_id_fkey'
  ) THEN
    ALTER TABLE departments
      ADD CONSTRAINT departments_head_user_id_fkey
      FOREIGN KEY (head_user_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'production_lines_supervisor_id_fkey'
  ) THEN
    ALTER TABLE production_lines
      ADD CONSTRAINT production_lines_supervisor_id_fkey
      FOREIGN KEY (supervisor_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
END;
$$;

-- Master data ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products_skus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (
    char_length(code) BETWEEN 2 AND 24
    AND code = upper(code)
    AND code ~ '^[A-Z0-9]+(?:-[A-Z0-9]+)*$'
  ),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  unit text NOT NULL CHECK (unit IN ('pcs', 'kg', 'm', 'box', 'litre')),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  default_daily_target integer NOT NULL CHECK (default_daily_target BETWEEN 1 AND 1000000),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type text NOT NULL CHECK (item_type IN ('raw_material', 'finished_good')),
  sku_id uuid REFERENCES products_skus(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  code text NOT NULL UNIQUE CHECK (
    char_length(code) BETWEEN 2 AND 32
    AND code = upper(code)
    AND code ~ '^[A-Z0-9]+(?:-[A-Z0-9]+)*$'
  ),
  unit text NOT NULL CHECK (char_length(btrim(unit)) BETWEEN 1 AND 24),
  quantity_on_hand integer NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  reorder_level integer NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  location text CHECK (location IS NULL OR char_length(location) <= 120),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inventory_items_finished_sku_check CHECK (
    item_type <> 'finished_good' OR sku_id IS NOT NULL
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS inventory_items_finished_sku_unique
  ON inventory_items (sku_id) WHERE item_type = 'finished_good';

-- Production -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS production_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE CHECK (order_number ~ '^PO-[0-9]{4}-[0-9]{4,}$'),
  sku_id uuid NOT NULL REFERENCES products_skus(id) ON DELETE RESTRICT,
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  line_id uuid NOT NULL REFERENCES production_lines(id) ON DELETE RESTRICT,
  supervisor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  batch_code text NOT NULL UNIQUE CHECK (batch_code ~ '^[A-Z]{3}-[0-9]{4}-[0-9]{3}$'),
  target_quantity integer NOT NULL CHECK (target_quantity BETWEEN 1 AND 1000000),
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  cancel_reason text CHECK (cancel_reason IS NULL OR char_length(cancel_reason) BETWEEN 5 AND 500),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT production_orders_due_after_created CHECK (
    due_date >= (created_at AT TIME ZONE 'Asia/Karachi')::date
  )
);

CREATE TABLE IF NOT EXISTS production_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_order_id uuid NOT NULL REFERENCES production_orders(id) ON DELETE RESTRICT,
  worker_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  line_id uuid NOT NULL REFERENCES production_lines(id) ON DELETE RESTRICT,
  unit_target integer NOT NULL CHECK (unit_target BETWEEN 1 AND 1000000),
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'done', 'cancelled')),
  assigned_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS work_and_output_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_order_id uuid NOT NULL REFERENCES production_orders(id) ON DELETE RESTRICT,
  assignment_id uuid REFERENCES production_assignments(id) ON DELETE SET NULL,
  worker_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  line_id uuid NOT NULL REFERENCES production_lines(id) ON DELETE RESTRICT,
  sku_id uuid NOT NULL REFERENCES products_skus(id) ON DELETE RESTRICT,
  batch_code text NOT NULL CHECK (batch_code ~ '^[A-Z]{3}-[0-9]{4}-[0-9]{3}$'),
  work_date date NOT NULL,
  hours_worked double precision NOT NULL CHECK (hours_worked > 0 AND hours_worked <= 24),
  target_quantity integer NOT NULL CHECK (target_quantity BETWEEN 1 AND 1000000),
  units_completed integer NOT NULL CHECK (units_completed >= 1),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved', 'rejected')),
  rejection_reason text CHECK (rejection_reason IS NULL OR char_length(rejection_reason) BETWEEN 5 AND 500),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS work_logs_one_active_per_assignment_date
  ON work_and_output_logs (assignment_id, work_date)
  WHERE assignment_id IS NOT NULL AND status <> 'rejected';

CREATE TABLE IF NOT EXISTS qc_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_log_id uuid NOT NULL REFERENCES work_and_output_logs(id) ON DELETE RESTRICT,
  production_order_id uuid NOT NULL REFERENCES production_orders(id) ON DELETE RESTRICT,
  batch_code text NOT NULL CHECK (batch_code ~ '^[A-Z]{3}-[0-9]{4}-[0-9]{3}$'),
  sku_id uuid NOT NULL REFERENCES products_skus(id) ON DELETE RESTRICT,
  submitted_units integer NOT NULL CHECK (submitted_units BETWEEN 0 AND 1000000),
  passed_units integer NOT NULL CHECK (passed_units BETWEEN 0 AND 1000000),
  defective_units integer NOT NULL CHECK (defective_units BETWEEN 0 AND 1000000),
  defect_reason text CHECK (defect_reason IN ('dimensional', 'surface_finish', 'assembly', 'material', 'packaging', 'other')),
  defect_notes text CHECK (defect_notes IS NULL OR char_length(defect_notes) <= 500),
  result text NOT NULL CHECK (result IN ('passed', 'hold_for_rework', 'rejected')),
  inspector_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  inspected_at timestamptz NOT NULL DEFAULT now(),
  received_into_stock boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qc_inspections_unit_equation CHECK (passed_units + defective_units = submitted_units),
  CONSTRAINT qc_inspections_defect_reason_required CHECK (defective_units = 0 OR defect_reason IS NOT NULL),
  CONSTRAINT qc_inspections_other_notes_check CHECK (
    defect_reason IS DISTINCT FROM 'other' OR char_length(btrim(coalesce(defect_notes, ''))) >= 5
  ),
  CONSTRAINT qc_inspections_result_rules CHECK (
    (result = 'rejected' AND passed_units = 0)
    OR (result = 'passed' AND passed_units >= 1)
    OR result = 'hold_for_rework'
  ),
  CONSTRAINT qc_inspections_received_check CHECK (result = 'passed' OR received_into_stock = false)
);

-- Inventory and materials ----------------------------------------------------
CREATE TABLE IF NOT EXISTS material_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_order_id uuid NOT NULL REFERENCES production_orders(id) ON DELETE RESTRICT,
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  requested_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  line_id uuid NOT NULL REFERENCES production_lines(id) ON DELETE RESTRICT,
  quantity_requested integer NOT NULL CHECK (quantity_requested BETWEEN 1 AND 1000000),
  quantity_issued integer NOT NULL DEFAULT 0 CHECK (quantity_issued >= 0 AND quantity_issued <= quantity_requested),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'issued', 'rejected')),
  rejection_reason text CHECK (rejection_reason IS NULL OR char_length(rejection_reason) BETWEEN 5 AND 500),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS dispatch_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  sku_id uuid REFERENCES products_skus(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
  destination text NOT NULL CHECK (char_length(btrim(destination)) BETWEEN 2 AND 120),
  reference text CHECK (reference IS NULL OR char_length(reference) <= 60),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  dispatched_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  movement_type text NOT NULL CHECK (movement_type IN ('in', 'out')),
  quantity integer NOT NULL CHECK (quantity BETWEEN 0 AND 1000000),
  reference_type text NOT NULL CHECK (reference_type IN ('material_request', 'receiving', 'dispatch', 'adjustment')),
  reference_id uuid,
  batch_code text CHECK (batch_code IS NULL OR batch_code ~ '^[A-Z]{3}-[0-9]{4}-[0-9]{3}$'),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  recorded_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Workforce ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  work_date date NOT NULL,
  clock_in timestamptz NOT NULL,
  clock_out timestamptz,
  break_minutes integer NOT NULL DEFAULT 0 CHECK (break_minutes BETWEEN 0 AND 1440),
  source text NOT NULL DEFAULT 'clock' CHECK (source IN ('clock', 'manual')),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_records_clock_order CHECK (clock_out IS NULL OR clock_out > clock_in)
);

CREATE TABLE IF NOT EXISTS line_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  line_id uuid NOT NULL REFERENCES production_lines(id) ON DELETE RESTRICT,
  production_order_id uuid REFERENCES production_orders(id) ON DELETE SET NULL,
  issue_type text NOT NULL CHECK (issue_type IN ('downtime', 'material_shortage')),
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title text CHECK (title IS NULL OR char_length(title) <= 120),
  notes text NOT NULL CHECK (char_length(btrim(notes)) BETWEEN 5 AND 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  escalated boolean NOT NULL DEFAULT false,
  escalation_note text CHECK (escalation_note IS NULL OR char_length(escalation_note) <= 500),
  escalated_at timestamptz,
  resolution_note text CHECK (resolution_note IS NULL OR char_length(resolution_note) BETWEEN 5 AND 500),
  reported_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  resolved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CONSTRAINT line_issues_resolved_check CHECK (
    status = 'open' OR (resolved_by IS NOT NULL AND resolved_at IS NOT NULL AND resolution_note IS NOT NULL)
  )
);

-- Auth, audit, and rate limiting ---------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (char_length(token_hash) = 64 AND token_hash ~ '^[0-9a-f]+$'),
  csrf_token text NOT NULL CHECK (char_length(csrf_token) >= 16),
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  user_agent text CHECK (user_agent IS NULL OR char_length(user_agent) <= 300),
  ip text CHECK (ip IS NULL OR char_length(ip) <= 64),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  ip text,
  success boolean NOT NULL DEFAULT false,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

-- Idempotent column upgrades for databases created before these columns existed.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'login_attempts' AND column_name = 'ip_address'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'login_attempts' AND column_name = 'ip'
  ) THEN
    ALTER TABLE login_attempts RENAME COLUMN ip_address TO ip;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'last_seen_at'
  ) THEN
    ALTER TABLE sessions ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now();
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'user_agent'
  ) THEN
    ALTER TABLE sessions ADD COLUMN user_agent text
      CHECK (user_agent IS NULL OR char_length(user_agent) <= 300);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'ip'
  ) THEN
    ALTER TABLE sessions ADD COLUMN ip text CHECK (ip IS NULL OR char_length(ip) <= 64);
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  actor_name text NOT NULL,
  actor_role text NOT NULL CHECK (actor_role IN (
    'worker', 'supervisor', 'qc_inspector', 'inventory_manager',
    'dept_head', 'plant_manager', 'admin'
  )),
  action text NOT NULL CHECK (char_length(action) > 0),
  table_name text NOT NULL CHECK (char_length(table_name) > 0),
  target_id uuid NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Idempotent constraint upgrades for databases created before these rules existed.
ALTER TABLE work_and_output_logs DROP CONSTRAINT IF EXISTS work_and_output_logs_units_completed_check;
ALTER TABLE work_and_output_logs
  ADD CONSTRAINT work_and_output_logs_units_completed_check CHECK (units_completed >= 1);

ALTER TABLE production_orders DROP CONSTRAINT IF EXISTS production_orders_due_after_created;
ALTER TABLE production_orders
  ADD CONSTRAINT production_orders_due_after_created CHECK (
    due_date >= (created_at AT TIME ZONE 'Asia/Karachi')::date
  );

-- Indexes --------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS production_lines_department_idx ON production_lines (department_id);
CREATE INDEX IF NOT EXISTS production_lines_supervisor_idx ON production_lines (supervisor_id);
CREATE INDEX IF NOT EXISTS users_department_idx ON users (department_id);
CREATE INDEX IF NOT EXISTS users_line_idx ON users (line_id);
CREATE INDEX IF NOT EXISTS users_supervisor_idx ON users (supervisor_id);
CREATE INDEX IF NOT EXISTS users_role_active_idx ON users (role, is_active);
CREATE INDEX IF NOT EXISTS products_skus_department_idx ON products_skus (department_id);
CREATE INDEX IF NOT EXISTS inventory_items_sku_idx ON inventory_items (sku_id);
CREATE INDEX IF NOT EXISTS inventory_items_type_idx ON inventory_items (item_type);
CREATE INDEX IF NOT EXISTS inventory_items_low_stock_idx ON inventory_items (quantity_on_hand, reorder_level);
CREATE INDEX IF NOT EXISTS production_orders_sku_idx ON production_orders (sku_id);
CREATE INDEX IF NOT EXISTS production_orders_department_idx ON production_orders (department_id);
CREATE INDEX IF NOT EXISTS production_orders_line_idx ON production_orders (line_id);
CREATE INDEX IF NOT EXISTS production_orders_supervisor_idx ON production_orders (supervisor_id);
CREATE INDEX IF NOT EXISTS production_orders_created_by_idx ON production_orders (created_by);
CREATE INDEX IF NOT EXISTS production_orders_status_due_idx ON production_orders (status, due_date);
CREATE INDEX IF NOT EXISTS production_orders_created_at_idx ON production_orders (created_at DESC);
CREATE INDEX IF NOT EXISTS production_assignments_order_idx ON production_assignments (production_order_id);
CREATE INDEX IF NOT EXISTS production_assignments_worker_status_idx ON production_assignments (worker_id, status);
CREATE INDEX IF NOT EXISTS production_assignments_line_status_idx ON production_assignments (line_id, status);
CREATE INDEX IF NOT EXISTS production_assignments_assigned_by_idx ON production_assignments (assigned_by);
CREATE INDEX IF NOT EXISTS work_logs_order_idx ON work_and_output_logs (production_order_id);
CREATE INDEX IF NOT EXISTS work_logs_assignment_idx ON work_and_output_logs (assignment_id);
CREATE INDEX IF NOT EXISTS work_logs_worker_date_idx ON work_and_output_logs (worker_id, work_date DESC);
CREATE INDEX IF NOT EXISTS work_logs_line_status_idx ON work_and_output_logs (line_id, status);
CREATE INDEX IF NOT EXISTS work_logs_status_submitted_idx ON work_and_output_logs (status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS work_logs_sku_idx ON work_and_output_logs (sku_id);
CREATE INDEX IF NOT EXISTS work_logs_reviewed_by_idx ON work_and_output_logs (reviewed_by);
CREATE INDEX IF NOT EXISTS qc_inspections_work_log_idx ON qc_inspections (work_log_id, inspected_at DESC);
CREATE INDEX IF NOT EXISTS qc_inspections_order_idx ON qc_inspections (production_order_id);
CREATE INDEX IF NOT EXISTS qc_inspections_sku_idx ON qc_inspections (sku_id);
CREATE INDEX IF NOT EXISTS qc_inspections_inspector_idx ON qc_inspections (inspector_id);
CREATE INDEX IF NOT EXISTS qc_inspections_result_idx ON qc_inspections (result, inspected_at DESC);
CREATE INDEX IF NOT EXISTS qc_inspections_receiving_idx ON qc_inspections (received_into_stock, result);
CREATE INDEX IF NOT EXISTS material_requests_order_idx ON material_requests (production_order_id);
CREATE INDEX IF NOT EXISTS material_requests_item_idx ON material_requests (inventory_item_id);
CREATE INDEX IF NOT EXISTS material_requests_requester_idx ON material_requests (requested_by);
CREATE INDEX IF NOT EXISTS material_requests_line_status_idx ON material_requests (line_id, status);
CREATE INDEX IF NOT EXISTS material_requests_decided_by_idx ON material_requests (decided_by);
CREATE INDEX IF NOT EXISTS material_requests_created_at_idx ON material_requests (created_at DESC);
CREATE INDEX IF NOT EXISTS dispatch_logs_item_idx ON dispatch_logs (inventory_item_id);
CREATE INDEX IF NOT EXISTS dispatch_logs_sku_idx ON dispatch_logs (sku_id);
CREATE INDEX IF NOT EXISTS dispatch_logs_recorded_by_idx ON dispatch_logs (recorded_by);
CREATE INDEX IF NOT EXISTS dispatch_logs_dispatched_at_idx ON dispatch_logs (dispatched_at DESC);
CREATE INDEX IF NOT EXISTS stock_movements_item_created_idx ON stock_movements (inventory_item_id, created_at DESC);
CREATE INDEX IF NOT EXISTS stock_movements_reference_idx ON stock_movements (reference_type, reference_id);
CREATE INDEX IF NOT EXISTS stock_movements_created_at_idx ON stock_movements (created_at DESC);
CREATE INDEX IF NOT EXISTS stock_movements_recorded_by_idx ON stock_movements (recorded_by);
CREATE INDEX IF NOT EXISTS attendance_records_user_date_idx ON attendance_records (user_id, work_date DESC);
CREATE INDEX IF NOT EXISTS attendance_records_work_date_idx ON attendance_records (work_date);
CREATE INDEX IF NOT EXISTS line_issues_line_status_idx ON line_issues (line_id, status);
CREATE INDEX IF NOT EXISTS line_issues_order_idx ON line_issues (production_order_id);
CREATE INDEX IF NOT EXISTS line_issues_status_severity_idx ON line_issues (status, severity);
CREATE INDEX IF NOT EXISTS line_issues_reported_by_idx ON line_issues (reported_by);
CREATE INDEX IF NOT EXISTS line_issues_resolved_by_idx ON line_issues (resolved_by);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS login_attempts_email_time_idx ON login_attempts (lower(email), attempted_at DESC);
CREATE INDEX IF NOT EXISTS login_attempts_ip_time_idx ON login_attempts (ip, attempted_at DESC);
CREATE INDEX IF NOT EXISTS login_attempts_attempted_at_idx ON login_attempts (attempted_at DESC);
CREATE INDEX IF NOT EXISTS login_attempts_success_time_idx ON login_attempts (success, attempted_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_actor_idx ON audit_logs (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_target_idx ON audit_logs (target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs (action);
CREATE INDEX IF NOT EXISTS audit_logs_table_name_idx ON audit_logs (table_name);

-- updated_at triggers --------------------------------------------------------
DO $$
DECLARE
  target_table text;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'departments', 'users', 'production_lines', 'products_skus',
    'inventory_items', 'production_orders', 'material_requests', 'attendance_records'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', target_table || '_set_updated_at', target_table);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      target_table || '_set_updated_at',
      target_table
    );
  END LOOP;
END;
$$;

-- Immutable ledger and append-only audit triggers ---------------------------
DROP TRIGGER IF EXISTS stock_movements_immutable ON stock_movements;
CREATE TRIGGER stock_movements_immutable
  BEFORE UPDATE OR DELETE ON stock_movements
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_change();

DROP TRIGGER IF EXISTS audit_logs_append_only ON audit_logs;
CREATE TRIGGER audit_logs_append_only
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_change();

-- Row Level Security: deny all through PostgREST. The backend server connects
-- directly with DATABASE_URL as the trusted database role.
DO $$
DECLARE
  target_table text;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'departments', 'users', 'production_lines', 'products_skus', 'inventory_items',
    'production_orders', 'production_assignments', 'work_and_output_logs',
    'qc_inspections', 'material_requests', 'dispatch_logs', 'stock_movements',
    'attendance_records', 'line_issues', 'sessions', 'login_attempts', 'audit_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', target_table);
  END LOOP;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated;
  END IF;
END;
$$;
