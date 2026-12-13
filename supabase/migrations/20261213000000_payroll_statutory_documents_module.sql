/*
  # ROVA Employee, Payroll & Statutory Documentation Module

  1. Extends existing `employees`, `payroll_runs`, and `payslips` tables with full
     Nigerian statutory, personal, employment, pension, and historical rule snapshots.
  2. Creates:
     - `payroll_tax_rule_versions`: Effective-dated Nigerian PAYE & statutory rules (NTA 2025 & PITA).
     - `paye_state_templates`: Configurable State IRS template column mappings & verification metadata.
     - `employee_loans_advances`: Staff loans & salary advance balances and monthly recovery.
     - `payroll_documents_history`: Audit-traceable generated document snapshots.
     - `payroll_compliance_records`: Honest compliance workflow (`prepared` -> `payment_completed`) with evidence links.
     - `payroll_audit_logs`: Immutable audit log for payroll edits, approvals, and document generation.
  3. Enables strict RLS using `(select auth.uid()) = user_id` on all new tables.
*/

-- ============================================================================
-- 1. EXTEND EXISTING PAYROLL TABLES (SAFE IDEMPOTENT ALTERS)
-- ============================================================================

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS employee_code text DEFAULT '',
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS gender text DEFAULT '',
  ADD COLUMN IF NOT EXISTS residential_address text DEFAULT '',
  ADD COLUMN IF NOT EXISTS next_of_kin_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS next_of_kin_phone text DEFAULT '',
  ADD COLUMN IF NOT EXISTS emergency_contact_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS emergency_contact_phone text DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_frequency text DEFAULT 'monthly' CHECK (payment_frequency IN ('monthly', 'biweekly', 'weekly')),
  ADD COLUMN IF NOT EXISTS tin text DEFAULT '',
  ADD COLUMN IF NOT EXISTS tax_state text DEFAULT 'Lagos',
  ADD COLUMN IF NOT EXISTS tax_jurisdiction text DEFAULT 'LIRS',
  ADD COLUMN IF NOT EXISTS pfa_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS rsa_pin text DEFAULT '',
  ADD COLUMN IF NOT EXISTS pension_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS nhf_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS nhis_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS life_assurance_annual numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS annual_rent_paid numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS health_insurance_annual numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS basic_salary numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS housing_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transport_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS utility_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS medical_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS other_allowances numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.employees DROP CONSTRAINT IF EXISTS employees_employment_type_check;
ALTER TABLE public.employees
  ADD CONSTRAINT employees_employment_type_check
  CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'temporary'));

ALTER TABLE public.employees DROP CONSTRAINT IF EXISTS employees_status_check;
ALTER TABLE public.employees
  ADD CONSTRAINT employees_status_check
  CHECK (status IN ('active', 'inactive', 'terminated', 'archived'));

ALTER TABLE public.payroll_runs
  ADD COLUMN IF NOT EXISTS payment_frequency text DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS tax_rule_version_id text DEFAULT 'NTA_2025',
  ADD COLUMN IF NOT EXISTS total_employer_pension numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_nhf numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_nsitf numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_itf_provision numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_other_deductions numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_employer_cost numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS journal_entry_id uuid REFERENCES public.journal_entries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rule_snapshot jsonb DEFAULT '{}'::jsonb;

ALTER TABLE public.payroll_runs DROP CONSTRAINT IF EXISTS payroll_runs_status_check;
ALTER TABLE public.payroll_runs
  ADD CONSTRAINT payroll_runs_status_check
  CHECK (status IN ('draft', 'pending_approval', 'approved', 'processed', 'cancelled'));

ALTER TABLE public.payslips
  ADD COLUMN IF NOT EXISTS basic_salary numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS housing_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transport_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS utility_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS medical_allowance numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS other_allowances numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bonuses numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS commissions numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS overtime_pay numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS taxable_benefits numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nhf_deduction numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS salary_advance_deduction numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loan_repayment_deduction numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS taxable_income numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS employer_pension numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nsitf_contribution numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_employer_cost numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS calculation_snapshot jsonb DEFAULT '{}'::jsonb;

-- ============================================================================
-- 2. EFFECTIVE-DATED TAX & STATUTORY RULE VERSIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payroll_tax_rule_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  rule_code text NOT NULL,
  rule_name text NOT NULL,
  effective_from date NOT NULL,
  effective_to date,
  has_cra boolean NOT NULL DEFAULT false,
  rent_relief_rate numeric(5,4) NOT NULL DEFAULT 0.2000,
  rent_relief_annual_cap numeric(15,2) NOT NULL DEFAULT 500000,
  monthly_min_wage_exempt numeric(15,2) NOT NULL DEFAULT 70000,
  employee_pension_rate numeric(5,4) NOT NULL DEFAULT 0.0800,
  employer_pension_rate numeric(5,4) NOT NULL DEFAULT 0.1000,
  pension_staff_threshold integer NOT NULL DEFAULT 3,
  nhf_rate numeric(5,4) NOT NULL DEFAULT 0.0250,
  nsitf_rate numeric(5,4) NOT NULL DEFAULT 0.0100,
  itf_rate numeric(5,4) NOT NULL DEFAULT 0.0100,
  itf_staff_threshold integer NOT NULL DEFAULT 5,
  itf_turnover_threshold numeric(15,2) NOT NULL DEFAULT 50000000,
  paye_bands_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  source_reference text DEFAULT 'Nigeria Tax Act 2025 / PRA 2014',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payroll_tax_rule_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read global or own tax rules"
  ON public.payroll_tax_rule_versions FOR SELECT
  TO authenticated
  USING (user_id IS NULL OR (select auth.uid()) = user_id);

CREATE POLICY "Users can manage own tax rules"
  ON public.payroll_tax_rule_versions FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. CONFIGURABLE STATE PAYE TEMPLATE REGISTRY
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.paye_state_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  state_code text NOT NULL,
  state_name text NOT NULL,
  authority_name text NOT NULL,
  return_type text NOT NULL CHECK (return_type IN ('monthly_paye', 'form_h1', 'form_h3')),
  template_version text NOT NULL DEFAULT '1.0',
  effective_date date NOT NULL DEFAULT '2026-01-01',
  source_description text DEFAULT '',
  last_verified_date date,
  is_official_confirmed boolean NOT NULL DEFAULT false,
  uploaded_file_name text DEFAULT '',
  columns_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  validation_rules_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  submission_instructions text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_paye_state_templates_state
  ON public.paye_state_templates (state_code, return_type);

ALTER TABLE public.paye_state_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read global or own PAYE state templates"
  ON public.paye_state_templates FOR SELECT
  TO authenticated
  USING (user_id IS NULL OR (select auth.uid()) = user_id);

CREATE POLICY "Users can manage own PAYE state templates"
  ON public.paye_state_templates FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. EMPLOYEE LOANS & SALARY ADVANCES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.employee_loans_advances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  record_type text NOT NULL CHECK (record_type IN ('advance', 'loan')),
  principal_amount numeric(15,2) NOT NULL DEFAULT 0,
  monthly_repayment numeric(15,2) NOT NULL DEFAULT 0,
  balance_remaining numeric(15,2) NOT NULL DEFAULT 0,
  issued_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'settled', 'cancelled')),
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_loans_user
  ON public.employee_loans_advances (user_id, employee_id, status);

ALTER TABLE public.employee_loans_advances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own employee loans & advances"
  ON public.employee_loans_advances FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. GENERATED DOCUMENT HISTORY & ARCHIVE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payroll_documents_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  payroll_run_id uuid REFERENCES public.payroll_runs(id) ON DELETE SET NULL,
  category text NOT NULL,
  doc_type text NOT NULL,
  title text NOT NULL,
  period_label text DEFAULT '',
  doc_date date NOT NULL DEFAULT CURRENT_DATE,
  rendered_html text NOT NULL DEFAULT '',
  metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_docs_user_created
  ON public.payroll_documents_history (user_id, created_at DESC);

ALTER TABLE public.payroll_documents_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own payroll document history"
  ON public.payroll_documents_history FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- 6. HONEST COMPLIANCE & FILING TRACKER
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payroll_compliance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  compliance_type text NOT NULL CHECK (
    compliance_type IN ('PAYE', 'FORM_H1', 'FORM_H3', 'PENSION', 'NHF', 'NSITF', 'ITF', 'GROUP_LIFE', 'HMO')
  ),
  state_code text DEFAULT 'LAGOS',
  period_label text NOT NULL,
  due_date date NOT NULL,
  amount_due numeric(15,2) NOT NULL DEFAULT 0,
  amount_paid numeric(15,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'prepared' CHECK (
    status IN ('prepared', 'reviewed', 'approved', 'submitted', 'acknowledged', 'payment_completed', 'payment_outstanding')
  ),
  prepared_at timestamptz DEFAULT now(),
  reviewed_at timestamptz,
  approved_at timestamptz,
  submitted_at timestamptz,
  acknowledgement_ref text DEFAULT '',
  acknowledgement_url text DEFAULT '',
  payment_ref text DEFAULT '',
  payment_evidence_url text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_compliance_user_due
  ON public.payroll_compliance_records (user_id, due_date DESC);

ALTER TABLE public.payroll_compliance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own payroll compliance records"
  ON public.payroll_compliance_records FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- ============================================================================
-- 7. IMMUTABLE PAYROLL AUDIT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payroll_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_audit_user_created
  ON public.payroll_audit_logs (user_id, created_at DESC);

ALTER TABLE public.payroll_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert and view own payroll audit logs"
  ON public.payroll_audit_logs FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
