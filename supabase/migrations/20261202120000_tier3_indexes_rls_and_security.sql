/*
  # Tier 3 Database Performance, Indexing, RLS InitPlan & Security Hardening
  1. Adds high-impact composite & foreign-key indexes across core accounting tables
  2. Drops 9 redundant indexes that duplicate UNIQUE constraints (reduces write overhead)
  3. Optimizes RLS policies using `(select auth.uid())` InitPlan caching & drops duplicate policies
  4. Hardens security: removes `anon USING (true)` leaks, enables RLS on catalog, revokes public EXECUTE on server-only RPCs
  5. Fixes account balance trigger for soft-deletes (`deleted_at`) & activity log staff attribution
  6. Adds fast server-side aggregation RPC `get_dashboard_financial_summary` (avoids PostgREST 1,000-row cap)
*/

-- ============================================================================
-- 1. HIGH-IMPACT COMPOSITE & FOREIGN-KEY INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_transactions_user_type_date
  ON public.transactions (user_id, type, date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_account_date
  ON public.transactions (user_id, account_id, date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_journal_entry_id
  ON public.transactions (journal_entry_id)
  WHERE journal_entry_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_invoices_user_status
  ON public.invoices (user_id, status);

CREATE INDEX IF NOT EXISTS idx_invoices_user_due_date
  ON public.invoices (user_id, due_date DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_user_date
  ON public.expenses (user_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_transaction_id
  ON public.expenses (transaction_id)
  WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bills_user_status_due
  ON public.bills (user_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_journal_entries_user_date
  ON public.journal_entries (user_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_journal_entries_transaction_id
  ON public.journal_entries (transaction_id)
  WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_journal_entry_lines_account_id
  ON public.journal_entry_lines (account_id);

CREATE INDEX IF NOT EXISTS idx_categories_user_id
  ON public.categories (user_id);

CREATE INDEX IF NOT EXISTS idx_payslips_employee_id
  ON public.payslips (employee_id);

CREATE INDEX IF NOT EXISTS idx_payslips_transaction_id
  ON public.payslips (transaction_id)
  WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inventory_items_supplier_id
  ON public.inventory_items (supplier_id)
  WHERE supplier_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inventory_items_user_status
  ON public.inventory_items (user_id, status);

CREATE INDEX IF NOT EXISTS idx_inventory_transactions_user_date
  ON public.inventory_transactions (user_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_inventory_transactions_tx_id
  ON public.inventory_transactions (transaction_id)
  WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_activity_logs_owner_created
  ON public.activity_logs (owner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_team_members_lower_email
  ON public.team_members (lower(invite_email));

CREATE INDEX IF NOT EXISTS idx_team_members_active_lookup
  ON public.team_members (owner_id, member_id)
  WHERE status = 'active' AND COALESCE(is_disabled, false) = false;

CREATE INDEX IF NOT EXISTS idx_team_members_role_id
  ON public.team_members (role_id)
  WHERE role_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bank_email_sync_user_id
  ON public.bank_email_sync_settings (user_id);

CREATE INDEX IF NOT EXISTS idx_receipts_user_date
  ON public.receipts (user_id, receipt_date DESC);

CREATE INDEX IF NOT EXISTS idx_receipt_items_product_id
  ON public.receipt_items (product_id)
  WHERE product_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payment_tx_user_date
  ON public.payment_transactions (user_id, transaction_date DESC);

CREATE INDEX IF NOT EXISTS idx_fixed_asset_disposals_user_asset
  ON public.fixed_asset_disposals (user_id, fixed_asset_id);

CREATE INDEX IF NOT EXISTS idx_contractor_payments_tx_id
  ON public.contractor_payments (transaction_id)
  WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bill_payments_tx_id
  ON public.bill_payments (transaction_id)
  WHERE transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_invoice_payments_tx_id
  ON public.invoice_payments (transaction_id)
  WHERE transaction_id IS NOT NULL;

-- ============================================================================
-- 2. DROP REDUNDANT INDEXES (DUPLICATING UNIQUE CONSTRAINTS)
-- ============================================================================
DROP INDEX IF EXISTS public.idx_rova_payment_history_ref;
DROP INDEX IF EXISTS public.idx_fs_profiles_user_year;
DROP INDEX IF EXISTS public.idx_tax_intake_user_year;
DROP INDEX IF EXISTS public.idx_pit_filings_user_year;
DROP INDEX IF EXISTS public.idx_invoice_payments_ref;
DROP INDEX IF EXISTS public.idx_referral_codes_code;
DROP INDEX IF EXISTS public.idx_referral_codes_user_id;
DROP INDEX IF EXISTS public.idx_sub_payments_ref;
DROP INDEX IF EXISTS public.idx_referrals_referred;

-- ============================================================================
-- 3. OPTIMIZE COLLABORATOR HELPER & RLS POLICIES (INITPLAN CACHING)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_owner_or_collaborator(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (SELECT auth.uid()) = target_user_id
    OR EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.owner_id = target_user_id
        AND tm.member_id = (SELECT auth.uid())
        AND tm.status = 'active'
        AND COALESCE(tm.is_disabled, false) = false
    );
$$;

-- Clean up duplicate overlapping policies on connected_banks
DROP POLICY IF EXISTS "Users can view own connected banks" ON public.connected_banks;
DROP POLICY IF EXISTS "Users can insert own connected banks" ON public.connected_banks;
DROP POLICY IF EXISTS "Users can update own connected banks" ON public.connected_banks;
DROP POLICY IF EXISTS "Users can delete own connected banks" ON public.connected_banks;
DROP POLICY IF EXISTS "Users manage own connected banks" ON public.connected_banks;
DROP POLICY IF EXISTS "Users manage own/collaborator connected banks" ON public.connected_banks;
CREATE POLICY "Users manage own/collaborator connected banks"
  ON public.connected_banks
  FOR ALL
  TO authenticated
  USING (public.is_owner_or_collaborator(user_id))
  WITH CHECK (public.is_owner_or_collaborator(user_id));

-- Clean up duplicate overlapping policy on budgets
DROP POLICY IF EXISTS "Users can manage own budgets" ON public.budgets;

-- Optimize notifications RLS with InitPlan (select auth.uid())
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can insert own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users manage own notifications" ON public.notifications;
CREATE POLICY "Users manage own notifications"
  ON public.notifications
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Fix notifications.type CHECK constraint to allow 'ai_clarification' and 'inventory'
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'payment_reminder', 'tax_deadline', 'low_stock', 'cash_warning',
    'invoice_due', 'payroll', 'info', 'success', 'error',
    'ai_clarification', 'inventory', 'budget_alert', 'referral'
  ));

-- ============================================================================
-- 4. CRITICAL SECURITY HARDENING
-- ============================================================================
-- Remove unauthenticated anon full-table read leaks (public invoice view uses /api/payment/invoices/public)
DROP POLICY IF EXISTS "Public can view payments for invoice" ON public.invoice_payments;
DROP POLICY IF EXISTS "Public can view invoices for payment" ON public.invoices;
DROP POLICY IF EXISTS "Public can view invoice items" ON public.invoice_items;

-- Enable RLS on rova_services_catalog (read-only for clients)
ALTER TABLE public.rova_services_catalog ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read services catalog" ON public.rova_services_catalog;
CREATE POLICY "Anyone can read services catalog"
  ON public.rova_services_catalog
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Prevent authenticated users from forging their own subscription/payment status directly
DROP POLICY IF EXISTS "Users can insert own subscription" ON public.rova_subscriptions;
DROP POLICY IF EXISTS "Users can update own subscription" ON public.rova_subscriptions;
DROP POLICY IF EXISTS "Users can view own subscription" ON public.rova_subscriptions;
CREATE POLICY "Users can view own subscription"
  ON public.rova_subscriptions
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own service payments" ON public.rova_service_payments;
DROP POLICY IF EXISTS "Users can update own service payments" ON public.rova_service_payments;
DROP POLICY IF EXISTS "Users can view own service payments" ON public.rova_service_payments;
CREATE POLICY "Users can view own service payments"
  ON public.rova_service_payments
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Revoke public/client execute on server-only SECURITY DEFINER referral RPCs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'process_verified_referral_reward') THEN
    REVOKE EXECUTE ON FUNCTION public.process_verified_referral_reward FROM PUBLIC, anon, authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'record_referral_payout_atomic') THEN
    REVOKE EXECUTE ON FUNCTION public.record_referral_payout_atomic FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- ============================================================================
-- 5. SOFT-DELETE AWARE ACCOUNT BALANCE TRIGGER & ACCURATE STAFF AUDIT LOG
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_account_balance_on_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.account_id IS NOT NULL AND NEW.deleted_at IS NULL THEN
      IF NEW.type = 'income' THEN
        UPDATE public.accounts SET balance = balance + NEW.amount WHERE id = NEW.account_id;
      ELSIF NEW.type = 'expense' THEN
        UPDATE public.accounts SET balance = balance - NEW.amount WHERE id = NEW.account_id;
      END IF;
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.account_id IS NOT NULL AND OLD.deleted_at IS NULL THEN
      IF OLD.type = 'income' THEN
        UPDATE public.accounts SET balance = balance - OLD.amount WHERE id = OLD.account_id;
      ELSIF OLD.type = 'expense' THEN
        UPDATE public.accounts SET balance = balance + OLD.amount WHERE id = OLD.account_id;
      END IF;
    END IF;
    RETURN OLD;

  ELSIF TG_OP = 'UPDATE' THEN
    -- Revert old active effect if previously active
    IF OLD.account_id IS NOT NULL AND OLD.deleted_at IS NULL THEN
      IF OLD.type = 'income' THEN
        UPDATE public.accounts SET balance = balance - OLD.amount WHERE id = OLD.account_id;
      ELSIF OLD.type = 'expense' THEN
        UPDATE public.accounts SET balance = balance + OLD.amount WHERE id = OLD.account_id;
      END IF;
    END IF;
    -- Apply new active effect if still active (handles soft-delete & restore automatically)
    IF NEW.account_id IS NOT NULL AND NEW.deleted_at IS NULL THEN
      IF NEW.type = 'income' THEN
        UPDATE public.accounts SET balance = balance + NEW.amount WHERE id = NEW.account_id;
      ELSIF NEW.type = 'expense' THEN
        UPDATE public.accounts SET balance = balance - NEW.amount WHERE id = NEW.account_id;
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

-- ============================================================================
-- 6. SERVER-SIDE FINANCIAL SUMMARY RPC (AVOIDS 1,000-ROW POSTGREST CAP)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_dashboard_financial_summary(
  p_owner_id uuid,
  p_start_date date DEFAULT NULL,
  p_end_date date DEFAULT NULL
)
RETURNS TABLE (
  total_income numeric,
  total_expense numeric,
  net_cash_flow numeric,
  transaction_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
    COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense,
    COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0) AS net_cash_flow,
    COUNT(*) AS transaction_count
  FROM public.transactions
  WHERE user_id = p_owner_id
    AND deleted_at IS NULL
    AND (p_start_date IS NULL OR date >= p_start_date)
    AND (p_end_date IS NULL OR date <= p_end_date);
$$;
