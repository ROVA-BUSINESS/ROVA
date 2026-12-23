-- RovaFlow Inventory Theft Prevention Enhancements
-- Extends existing inventory_items, inventory_transactions, transactions,
-- activity_logs, and notifications tables WITHOUT duplicating staff activity logs.

-- 1. Preserve transaction audit trail on soft-delete / cancellation / reversal
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deletion_reason text;

CREATE INDEX IF NOT EXISTS idx_transactions_user_deleted_at
  ON public.transactions(user_id, deleted_at);

-- 2. Track actor directly on inventory_transactions for fast movement history display
ALTER TABLE public.inventory_transactions
  ADD COLUMN IF NOT EXISTS recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS recorded_by_name text,
  ADD COLUMN IF NOT EXISTS recorded_by_email text;

-- 3. Safely extend activity_logs action CHECK constraint (reuse existing table!)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.activity_logs'::regclass
      AND conname = 'activity_logs_action_check'
  ) THEN
    ALTER TABLE public.activity_logs DROP CONSTRAINT activity_logs_action_check;
  END IF;
END $$;

ALTER TABLE public.activity_logs
  ADD CONSTRAINT activity_logs_action_check
  CHECK (action IN (
    'created', 'updated', 'deleted', 'viewed', 'processed', 'sent', 'paid', 'approved',
    'adjusted', 'audited', 'counted', 'cancelled', 'reversed'
  ));

-- Allow active team members to write activity_logs for their business owner
DROP POLICY IF EXISTS "Users can insert activity logs" ON public.activity_logs;
CREATE POLICY "Users and active staff can insert activity logs"
  ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND (
      auth.uid() = owner_id
      OR EXISTS (
        SELECT 1 FROM public.team_members tm
        WHERE tm.owner_id = activity_logs.owner_id
          AND tm.member_id = auth.uid()
          AND tm.status = 'active'
      )
    )
  );

-- 4. Ensure notifications supports inventory/audit alerts and message column
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS message text DEFAULT '';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.notifications'::regclass
      AND conname = 'notifications_type_check'
  ) THEN
    ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
  END IF;
END $$;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'payment_reminder', 'tax_deadline', 'low_stock', 'cash_warning', 'invoice_due',
    'payroll', 'info', 'success', 'error', 'ai_clarification',
    'inventory', 'stock_audit', 'security_alert'
  ));

-- Allow active team members to insert notifications targeting their business owner
DROP POLICY IF EXISTS "Users can insert own notifications" ON public.notifications;
CREATE POLICY "Users and active staff can insert owner notifications"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.owner_id = notifications.user_id
        AND tm.member_id = auth.uid()
        AND tm.status = 'active'
    )
  );

-- 5. Deduplication log for automated admin alert & reconciliation emails
CREATE TABLE IF NOT EXISTS public.admin_alert_email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_key text NOT NULL,
  alert_type text NOT NULL CHECK (alert_type IN (
    'inventory_change',
    'transaction_deleted',
    'stock_discrepancy',
    'stock_reconciliation_reminder',
    'stock_reconciliation_overdue'
  )),
  recipient_email text,
  subject text,
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'skipped_no_key', 'failed')),
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE (owner_id, event_key)
);

ALTER TABLE public.admin_alert_email_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view own alert email logs" ON public.admin_alert_email_logs;
CREATE POLICY "Owners can view own alert email logs"
  ON public.admin_alert_email_logs FOR SELECT TO authenticated
  USING (auth.uid() = owner_id);

CREATE INDEX IF NOT EXISTS idx_admin_alert_email_logs_owner
  ON public.admin_alert_email_logs(owner_id, created_at DESC);

-- 6. Configurable stock reconciliation reminder settings per business owner
CREATE TABLE IF NOT EXISTS public.stock_reconciliation_settings (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  frequency text NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('monthly', 'biweekly', 'weekly')),
  day_of_month integer NOT NULL DEFAULT 28 CHECK (day_of_month BETWEEN 1 AND 28),
  reminder_email boolean NOT NULL DEFAULT true,
  reminder_in_app boolean NOT NULL DEFAULT true,
  last_count_date date,
  next_due_date date,
  last_reminded_at timestamptz,
  last_overdue_reminded_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.stock_reconciliation_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners and active staff can read reconciliation settings" ON public.stock_reconciliation_settings;
CREATE POLICY "Owners and active staff can read reconciliation settings"
  ON public.stock_reconciliation_settings FOR SELECT TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.owner_id = stock_reconciliation_settings.owner_id
        AND tm.member_id = auth.uid()
        AND tm.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Owners can manage reconciliation settings" ON public.stock_reconciliation_settings;
CREATE POLICY "Owners can manage reconciliation settings"
  ON public.stock_reconciliation_settings FOR ALL TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- 7. Physical stock counts (blind count verification & discrepancy tracking)
CREATE TABLE IF NOT EXISTS public.stock_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  counted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  counted_by_email text,
  counted_by_name text,
  expected_quantity numeric(15,3) NOT NULL,
  counted_quantity numeric(15,3) NOT NULL,
  discrepancy numeric(15,3) GENERATED ALWAYS AS (counted_quantity - expected_quantity) STORED,
  discrepancy_value numeric(15,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'matched' CHECK (status IN ('matched', 'flagged', 'reviewed', 'resolved')),
  classification text CHECK (classification IN (
    'normal_variance', 'unrecorded_sale', 'damaged', 'counting_error', 'under_investigation', 'other'
  )),
  notes text DEFAULT '',
  admin_notes text DEFAULT '',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  count_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.stock_counts ENABLE ROW LEVEL SECURITY;

-- IMPORTANT: Only business owners can directly SELECT stock_counts so staff
-- cannot inspect expected_quantity or discrepancy before/after blind counts.
DROP POLICY IF EXISTS "Owners can view own stock counts" ON public.stock_counts;
CREATE POLICY "Owners can view own stock counts"
  ON public.stock_counts FOR SELECT TO authenticated
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Owners can update own stock counts" ON public.stock_counts;
CREATE POLICY "Owners can update own stock counts"
  ON public.stock_counts FOR UPDATE TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE INDEX IF NOT EXISTS idx_stock_counts_owner_date
  ON public.stock_counts(owner_id, count_date DESC);
CREATE INDEX IF NOT EXISTS idx_stock_counts_item_date
  ON public.stock_counts(item_id, count_date DESC);
CREATE INDEX IF NOT EXISTS idx_stock_counts_owner_status
  ON public.stock_counts(owner_id, status);

-- 8. Server-side blind stock count submission RPC
--    Computes expected_quantity server-side, logs to existing activity_logs,
--    flags discrepancies for admin review (NOT classified as theft), and
--    withholds expected_quantity/discrepancy from staff responses.
CREATE OR REPLACE FUNCTION public.submit_blind_stock_count(
  p_owner_id uuid,
  p_item_id uuid,
  p_counted_quantity numeric,
  p_notes text DEFAULT '',
  p_count_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_is_owner boolean := false;
  v_is_staff boolean := false;
  v_caller_email text := '';
  v_caller_name text := '';
  v_item record;
  v_expected numeric(15,3);
  v_discrepancy numeric(15,3);
  v_discrepancy_value numeric(15,2);
  v_status text;
  v_count_id uuid;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_counted_quantity IS NULL OR p_counted_quantity < 0 THEN
    RAISE EXCEPTION 'Counted quantity must be zero or greater';
  END IF;

  v_is_owner := (v_caller_id = p_owner_id);

  IF NOT v_is_owner THEN
    SELECT true, COALESCE(tm.email, ''), COALESCE(tm.name, '')
      INTO v_is_staff, v_caller_email, v_caller_name
    FROM public.team_members tm
    WHERE tm.owner_id = p_owner_id
      AND tm.member_id = v_caller_id
      AND tm.status = 'active'
    LIMIT 1;

    IF NOT COALESCE(v_is_staff, false) THEN
      RAISE EXCEPTION 'Not authorized to submit stock counts for this business';
    END IF;
  ELSE
    SELECT COALESCE(p.full_name, '') INTO v_caller_name
    FROM public.profiles p
    WHERE p.id = v_caller_id;
  END IF;

  IF v_caller_email = '' THEN
    SELECT COALESCE(u.email, '') INTO v_caller_email
    FROM auth.users u
    WHERE u.id = v_caller_id;
  END IF;

  SELECT id, name, unit, sku, current_stock, cost_price, selling_price
    INTO v_item
  FROM public.inventory_items
  WHERE id = p_item_id AND user_id = p_owner_id;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Inventory item not found';
  END IF;

  v_expected := COALESCE(v_item.current_stock, 0);
  v_discrepancy := p_counted_quantity - v_expected;
  v_discrepancy_value := ABS(v_discrepancy) * COALESCE(NULLIF(v_item.cost_price, 0), v_item.selling_price, 0);
  v_status := CASE WHEN v_discrepancy = 0 THEN 'matched' ELSE 'flagged' END;

  INSERT INTO public.stock_counts (
    owner_id, item_id, counted_by, counted_by_email, counted_by_name,
    expected_quantity, counted_quantity, discrepancy_value,
    status, notes, count_date
  ) VALUES (
    p_owner_id, p_item_id, v_caller_id, NULLIF(v_caller_email, ''), NULLIF(v_caller_name, ''),
    v_expected, p_counted_quantity, v_discrepancy_value,
    v_status, COALESCE(p_notes, ''), COALESCE(p_count_date, CURRENT_DATE)
  )
  RETURNING id INTO v_count_id;

  -- Reuse existing activity_logs table
  INSERT INTO public.activity_logs (
    user_id, owner_id, action, entity_type, entity_id, entity_label, metadata
  ) VALUES (
    v_caller_id,
    p_owner_id,
    'counted',
    'inventory',
    p_item_id::text,
    v_item.name,
    jsonb_build_object(
      'stock_count_id', v_count_id,
      'counted_quantity', p_counted_quantity,
      'expected_quantity', v_expected,
      'discrepancy', v_discrepancy,
      'status', v_status,
      'count_date', COALESCE(p_count_date, CURRENT_DATE),
      'staff_email', NULLIF(v_caller_email, ''),
      'staff_name', NULLIF(v_caller_name, ''),
      'notes', COALESCE(p_notes, '')
    )
  );

  -- Update last_count_date in reconciliation settings
  INSERT INTO public.stock_reconciliation_settings (owner_id, last_count_date, updated_at)
  VALUES (p_owner_id, COALESCE(p_count_date, CURRENT_DATE), now())
  ON CONFLICT (owner_id) DO UPDATE
    SET last_count_date = GREATEST(COALESCE(stock_reconciliation_settings.last_count_date, EXCLUDED.last_count_date), EXCLUDED.last_count_date),
        updated_at = now();

  -- Notify owner immediately if a discrepancy is flagged for review
  IF v_discrepancy <> 0 THEN
    INSERT INTO public.notifications (
      user_id, type, severity, title, message, body, action_url, action_label, is_read
    ) VALUES (
      p_owner_id,
      'stock_audit',
      'warning',
      'Stock Discrepancy Flagged: ' || v_item.name,
      COALESCE(NULLIF(v_caller_name, ''), NULLIF(v_caller_email, ''), 'Staff member')
        || ' counted ' || p_counted_quantity || ' ' || COALESCE(v_item.unit, 'units')
        || ' (expected ' || v_expected || ', difference ' || CASE WHEN v_discrepancy > 0 THEN '+' ELSE '' END || v_discrepancy
        || '). Flagged for review — not automatically classified as theft.',
      'Physical count variance detected on ' || v_item.name || '.',
      '/app/inventory?tab=audit',
      'Review Discrepancy',
      false
    );
  END IF;

  -- Strictly withhold expected_quantity and discrepancy from non-owner (staff) callers
  IF v_is_owner THEN
    RETURN jsonb_build_object(
      'id', v_count_id,
      'item_id', p_item_id,
      'counted_quantity', p_counted_quantity,
      'expected_quantity', v_expected,
      'discrepancy', v_discrepancy,
      'discrepancy_value', v_discrepancy_value,
      'status', v_status,
      'count_date', COALESCE(p_count_date, CURRENT_DATE)
    );
  ELSE
    RETURN jsonb_build_object(
      'id', v_count_id,
      'item_id', p_item_id,
      'counted_quantity', p_counted_quantity,
      'status', 'submitted',
      'count_date', COALESCE(p_count_date, CURRENT_DATE)
    );
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_blind_stock_count(uuid, uuid, numeric, text, date) TO authenticated;
