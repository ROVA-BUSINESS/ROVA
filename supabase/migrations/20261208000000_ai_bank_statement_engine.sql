/*
  # Rova Financial Records Engine — AI Bank Statement Processing & Classification
  1. `statement_imports`: Audit header for every uploaded bank statement (PDF/CSV),
     staging & finalized status, processing counters, and PIT Tax Ledger summary.
  2. `statement_import_items`: Every extracted transaction row with counterparty grouping,
     AI suggestion, user explanation, classification status, duplicate flags, and
     idempotent `posted_transaction_id` link to `public.transactions`.
  3. `statement_audit_logs`: Immutable audit trail for uploads, classifications,
     user overrides, finalization, and PIT-to-main-books exports.
  4. Private Supabase Storage bucket `bank-statements` for original statement archival.
*/

CREATE TABLE IF NOT EXISTS public.statement_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'financial_records'
    CHECK (mode IN ('financial_records', 'pit')),
  bank_name text DEFAULT '',
  account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  account_holder_name text DEFAULT '',
  account_number text DEFAULT '',
  statement_period text DEFAULT '',
  file_name text NOT NULL,
  file_type text NOT NULL DEFAULT 'pdf',
  file_size_bytes bigint DEFAULT 0,
  storage_path text DEFAULT '',
  status text NOT NULL DEFAULT 'reviewing'
    CHECK (status IN ('draft', 'reviewing', 'finalized')),
  total_extracted integer NOT NULL DEFAULT 0,
  total_grouped integer NOT NULL DEFAULT 0,
  total_classified integer NOT NULL DEFAULT 0,
  total_awaiting_review integer NOT NULL DEFAULT 0,
  total_manual_attention integer NOT NULL DEFAULT 0,
  total_money_in numeric(15,2) NOT NULL DEFAULT 0,
  total_money_out numeric(15,2) NOT NULL DEFAULT 0,
  pit_summary jsonb DEFAULT '{}'::jsonb,
  exported_to_main_books boolean NOT NULL DEFAULT false,
  exported_at timestamptz,
  finalized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_statement_imports_user_created
  ON public.statement_imports (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_statement_imports_user_mode
  ON public.statement_imports (user_id, mode, status);

CREATE TABLE IF NOT EXISTS public.statement_import_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id uuid NOT NULL REFERENCES public.statement_imports(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  row_index integer NOT NULL DEFAULT 0,
  tx_date date NOT NULL,
  description text NOT NULL DEFAULT '',
  reference text DEFAULT '',
  counterparty text DEFAULT '',
  group_key text DEFAULT '',
  direction text NOT NULL CHECK (direction IN ('in', 'out')),
  amount numeric(15,2) NOT NULL DEFAULT 0,
  running_balance numeric(15,2),
  classification_status text NOT NULL DEFAULT 'unclassified'
    CHECK (classification_status IN ('unclassified', 'auto_suggested', 'confirmed', 'excluded', 'duplicate')),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  category_name text DEFAULT '',
  classification_type text NOT NULL DEFAULT 'ordinary'
    CHECK (classification_type IN ('ordinary', 'asset_purchase', 'owner_drawings', 'capital_contribution', 'loan', 'transfer')),
  pit_bucket text DEFAULT ''
    CHECK (pit_bucket IN ('', 'employment_income', 'business_income', 'other_taxable_income', 'loan', 'personal_transfer', 'capital_contribution', 'refund_non_income', 'expense_excluded')),
  is_internal_transfer boolean NOT NULL DEFAULT false,
  is_reversal_or_refund boolean NOT NULL DEFAULT false,
  is_duplicate boolean NOT NULL DEFAULT false,
  duplicate_reason text DEFAULT '',
  needs_manual_attention boolean NOT NULL DEFAULT false,
  ai_confidence numeric(4,2),
  ai_explanation text DEFAULT '',
  user_explanation text DEFAULT '',
  posted_transaction_id uuid REFERENCES public.transactions(id) ON DELETE SET NULL,
  raw_payload jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_statement_items_import
  ON public.statement_import_items (import_id, row_index);

CREATE INDEX IF NOT EXISTS idx_statement_items_user_group
  ON public.statement_import_items (user_id, import_id, group_key);

CREATE TABLE IF NOT EXISTS public.statement_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  import_id uuid REFERENCES public.statement_imports(id) ON DELETE CASCADE,
  action text NOT NULL,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_statement_audit_user
  ON public.statement_audit_logs (user_id, created_at DESC);

ALTER TABLE public.statement_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.statement_import_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.statement_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own/collaborator statement imports" ON public.statement_imports;
CREATE POLICY "Users manage own/collaborator statement imports"
  ON public.statement_imports FOR ALL TO authenticated
  USING (public.is_owner_or_collaborator(user_id))
  WITH CHECK (public.is_owner_or_collaborator(user_id));

DROP POLICY IF EXISTS "Users manage own/collaborator statement items" ON public.statement_import_items;
CREATE POLICY "Users manage own/collaborator statement items"
  ON public.statement_import_items FOR ALL TO authenticated
  USING (public.is_owner_or_collaborator(user_id))
  WITH CHECK (public.is_owner_or_collaborator(user_id));

DROP POLICY IF EXISTS "Users manage own/collaborator statement audit logs" ON public.statement_audit_logs;
CREATE POLICY "Users manage own/collaborator statement audit logs"
  ON public.statement_audit_logs FOR ALL TO authenticated
  USING (public.is_owner_or_collaborator(user_id))
  WITH CHECK (public.is_owner_or_collaborator(user_id));

-- Private storage bucket for preserving original uploaded bank statements
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('bank-statements', 'bank-statements', false, 20971520)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users can upload own bank statements" ON storage.objects;
CREATE POLICY "Users can upload own bank statements"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'bank-statements' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can read own bank statements" ON storage.objects;
CREATE POLICY "Users can read own bank statements"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'bank-statements' AND (storage.foldername(name))[1] = auth.uid()::text);
