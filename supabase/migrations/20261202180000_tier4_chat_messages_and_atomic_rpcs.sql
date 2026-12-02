/*
  # Tier 4 Deep Schema Normalization & Atomic Accounting RPCs
  1. Normalizes `chat_conversations.messages` JSONB into `public.chat_messages`
     with composite `(conversation_id, created_at ASC)` index and InitPlan-cached RLS
     so AI chat turns append single rows instead of rewriting entire JSONB blobs.
  2. Adds `public.post_balanced_journal_entry_atomic(...)` (SECURITY INVOKER,
     enforces `SUM(debit) = SUM(credit) > 0` and `accounting_lock_date`, inserts
     `journal_entries` + `journal_entry_lines` in one transaction).
  3. Adds `public.record_stock_movement_atomic(...)` (SECURITY INVOKER, row-level
     `FOR UPDATE` lock on `inventory_items`, weighted-average cost support, atomic
     insert into `inventory_transactions` + optional linked `transactions` row).
*/

-- ============================================================================
-- 1. NORMALIZED CHAT MESSAGES TABLE (ELIMINATES FULL-ROW JSONB TOAST REWRITES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_created
  ON public.chat_messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id
  ON public.chat_messages (user_id);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own chat messages" ON public.chat_messages;
CREATE POLICY "Users can view own chat messages"
  ON public.chat_messages
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own chat messages" ON public.chat_messages;
CREATE POLICY "Users can insert own chat messages"
  ON public.chat_messages
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own chat messages" ON public.chat_messages;
CREATE POLICY "Users can update own chat messages"
  ON public.chat_messages
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own chat messages" ON public.chat_messages;
CREATE POLICY "Users can delete own chat messages"
  ON public.chat_messages
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Idempotent one-time backfill from legacy chat_conversations.messages JSONB array
INSERT INTO public.chat_messages (conversation_id, user_id, role, content, metadata, created_at)
SELECT
  c.id AS conversation_id,
  c.user_id,
  CASE
    WHEN (elem->>'role') IN ('user', 'assistant', 'system') THEN elem->>'role'
    ELSE 'assistant'
  END AS role,
  COALESCE(elem->>'content', '') AS content,
  jsonb_strip_nulls(
    jsonb_build_object(
      'client_id', elem->>'id',
      'actions', elem->'actions',
      'mediaType', elem->>'mediaType',
      'mediaUrl', elem->>'mediaUrl',
      'mediaMetadata', elem->'mediaMetadata'
    )
  ) AS metadata,
  COALESCE(
    NULLIF(elem->>'timestamp', '')::timestamptz,
    c.created_at + (ord * interval '1 millisecond')
  ) AS created_at
FROM public.chat_conversations c
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(c.messages) = 'array' THEN c.messages
    ELSE '[]'::jsonb
  END
) WITH ORDINALITY AS t(elem, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM public.chat_messages cm WHERE cm.conversation_id = c.id
);

-- ============================================================================
-- 2. ATOMIC BALANCED JOURNAL ENTRY RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.post_balanced_journal_entry_atomic(
  p_user_id uuid,
  p_date date,
  p_description text,
  p_reference text DEFAULT '',
  p_source text DEFAULT 'manual',
  p_entry_number text DEFAULT NULL,
  p_lines jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_is_authorized boolean := false;
  v_lock_date date;
  v_total_debit numeric(15,2) := 0;
  v_total_credit numeric(15,2) := 0;
  v_valid_lines integer := 0;
  v_entry_number text;
  v_source text;
  v_journal_entry_id uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_caller = p_user_id THEN
    v_is_authorized := true;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.owner_id = p_user_id
        AND tm.member_id = v_caller
        AND tm.status = 'active'
        AND COALESCE(tm.is_disabled, false) = false
    ) INTO v_is_authorized;
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'Not authorized to post journal entries for this business';
  END IF;

  -- Enforce accounting period lock date
  SELECT accounting_lock_date INTO v_lock_date
  FROM public.profiles
  WHERE id = p_user_id;

  IF v_lock_date IS NOT NULL AND p_date <= v_lock_date THEN
    RAISE EXCEPTION 'Accounting period is locked through %. Entries on or before this date cannot be posted.', v_lock_date;
  END IF;

  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' THEN
    RAISE EXCEPTION 'Journal entry lines must be a non-empty JSON array';
  END IF;

  SELECT
    COALESCE(SUM(ROUND(COALESCE((line->>'debit')::numeric, 0), 2)), 0),
    COALESCE(SUM(ROUND(COALESCE((line->>'credit')::numeric, 0), 2)), 0),
    COUNT(*) FILTER (
      WHERE ROUND(COALESCE((line->>'debit')::numeric, 0), 2) > 0
         OR ROUND(COALESCE((line->>'credit')::numeric, 0), 2) > 0
    )
  INTO v_total_debit, v_total_credit, v_valid_lines
  FROM jsonb_array_elements(p_lines) AS line;

  IF v_valid_lines < 2 THEN
    RAISE EXCEPTION 'A balanced journal entry requires at least 2 non-zero lines';
  END IF;

  IF v_total_debit <= 0 OR ABS(v_total_debit - v_total_credit) > 0.01 THEN
    RAISE EXCEPTION 'Unbalanced journal entry: Total Debits (%) must equal Total Credits (%) and be > 0',
      v_total_debit, v_total_credit;
  END IF;

  v_source := CASE
    WHEN p_source IN ('manual', 'transaction', 'invoice', 'auto') THEN p_source
    ELSE 'manual'
  END;
  v_entry_number := COALESCE(NULLIF(trim(p_entry_number), ''), 'JE-' || right((extract(epoch FROM clock_timestamp()) * 1000)::bigint::text, 6));

  INSERT INTO public.journal_entries (
    user_id,
    entry_number,
    date,
    description,
    reference,
    source,
    is_posted
  )
  VALUES (
    p_user_id,
    v_entry_number,
    p_date,
    COALESCE(p_description, ''),
    COALESCE(p_reference, ''),
    v_source,
    true
  )
  RETURNING id INTO v_journal_entry_id;

  INSERT INTO public.journal_entry_lines (
    journal_entry_id,
    account_id,
    account_name,
    description,
    debit,
    credit
  )
  SELECT
    v_journal_entry_id,
    NULLIF(line->>'account_id', '')::uuid,
    COALESCE(NULLIF(trim(line->>'account_name'), ''), 'General Account'),
    COALESCE(line->>'description', ''),
    ROUND(COALESCE((line->>'debit')::numeric, 0), 2),
    ROUND(COALESCE((line->>'credit')::numeric, 0), 2)
  FROM jsonb_array_elements(p_lines) AS line
  WHERE ROUND(COALESCE((line->>'debit')::numeric, 0), 2) > 0
     OR ROUND(COALESCE((line->>'credit')::numeric, 0), 2) > 0;

  RETURN v_journal_entry_id;
END;
$$;

REVOKE ALL ON FUNCTION public.post_balanced_journal_entry_atomic(uuid, date, text, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.post_balanced_journal_entry_atomic(uuid, date, text, text, text, text, jsonb) TO authenticated;

-- ============================================================================
-- 3. ATOMIC STOCK MOVEMENT RPC (ROW-LEVEL FOR UPDATE LOCK + LINKED TRANSACTION)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.record_stock_movement_atomic(
  p_user_id uuid,
  p_item_id uuid,
  p_movement_type text,
  p_quantity numeric,
  p_stock_delta numeric DEFAULT NULL,
  p_unit_cost numeric DEFAULT NULL,
  p_date date DEFAULT CURRENT_DATE,
  p_notes text DEFAULT '',
  p_reference text DEFAULT '',
  p_update_weighted_cost boolean DEFAULT false,
  p_post_tx_type text DEFAULT NULL,
  p_post_tx_amount numeric DEFAULT 0,
  p_post_tx_description text DEFAULT NULL,
  p_post_tx_notes text DEFAULT ''
)
RETURNS TABLE (
  inventory_transaction_id uuid,
  transaction_id uuid,
  new_stock numeric,
  new_cost_price numeric
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := (SELECT auth.uid());
  v_is_authorized boolean := false;
  v_item record;
  v_delta numeric(15,3);
  v_prev_stock numeric(15,3);
  v_prev_cost numeric(15,2);
  v_eff_unit_cost numeric(15,2);
  v_new_stock numeric(15,3);
  v_new_cost numeric(15,2);
  v_tx_id uuid := NULL;
  v_inv_tx_id uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_caller = p_user_id THEN
    v_is_authorized := true;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.owner_id = p_user_id
        AND tm.member_id = v_caller
        AND tm.status = 'active'
        AND COALESCE(tm.is_disabled, false) = false
    ) INTO v_is_authorized;
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'Not authorized to record stock movements for this business';
  END IF;

  IF p_movement_type NOT IN ('purchase', 'sale', 'adjustment', 'return', 'write_off') THEN
    RAISE EXCEPTION 'Invalid inventory movement type: %', p_movement_type;
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Movement quantity must be greater than zero';
  END IF;

  -- Row-level lock prevents concurrent lost updates on current_stock & cost_price
  SELECT id, current_stock, cost_price, name, unit
  INTO v_item
  FROM public.inventory_items
  WHERE id = p_item_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory item not found or access denied';
  END IF;

  v_prev_stock := GREATEST(0, COALESCE(v_item.current_stock, 0));
  v_prev_cost := GREATEST(0, COALESCE(v_item.cost_price, 0));
  v_eff_unit_cost := ROUND(COALESCE(p_unit_cost, v_prev_cost, 0), 2);

  v_delta := COALESCE(
    p_stock_delta,
    CASE
      WHEN p_movement_type IN ('purchase', 'return') THEN p_quantity
      WHEN p_movement_type IN ('sale', 'write_off') THEN -p_quantity
      ELSE p_quantity
    END
  );

  v_new_stock := GREATEST(0, v_prev_stock + v_delta);
  v_new_cost := v_prev_cost;

  IF p_update_weighted_cost AND p_movement_type = 'purchase' AND v_eff_unit_cost > 0 THEN
    IF v_prev_stock > 0 AND v_prev_cost > 0 THEN
      v_new_cost := ROUND(((v_prev_stock * v_prev_cost) + (p_quantity * v_eff_unit_cost)) / (v_prev_stock + p_quantity), 2);
    ELSE
      v_new_cost := v_eff_unit_cost;
    END IF;
  END IF;

  -- Optionally post linked financial transaction (COGS / write-off / purchase) in same transaction
  IF p_post_tx_type IN ('income', 'expense') AND COALESCE(p_post_tx_amount, 0) > 0 THEN
    INSERT INTO public.transactions (
      user_id,
      amount,
      type,
      description,
      date,
      notes
    )
    VALUES (
      p_user_id,
      ROUND(p_post_tx_amount, 2),
      p_post_tx_type,
      COALESCE(NULLIF(trim(p_post_tx_description), ''), 'Inventory ' || p_movement_type || ' — ' || v_item.name),
      COALESCE(p_date, CURRENT_DATE),
      COALESCE(p_post_tx_notes, '')
    )
    RETURNING id INTO v_tx_id;
  END IF;

  INSERT INTO public.inventory_transactions (
    user_id,
    item_id,
    transaction_id,
    type,
    quantity,
    unit_cost,
    total_cost,
    reference,
    notes,
    date
  )
  VALUES (
    p_user_id,
    p_item_id,
    v_tx_id,
    p_movement_type,
    p_quantity,
    v_eff_unit_cost,
    ROUND(p_quantity * v_eff_unit_cost, 2),
    COALESCE(p_reference, ''),
    COALESCE(p_notes, ''),
    COALESCE(p_date, CURRENT_DATE)
  )
  RETURNING id INTO v_inv_tx_id;

  UPDATE public.inventory_items
  SET
    current_stock = v_new_stock,
    cost_price = v_new_cost,
    updated_at = now()
  WHERE id = p_item_id AND user_id = p_user_id;

  RETURN QUERY SELECT v_inv_tx_id, v_tx_id, v_new_stock, v_new_cost;
END;
$$;

REVOKE ALL ON FUNCTION public.record_stock_movement_atomic(uuid, uuid, text, numeric, numeric, numeric, date, text, text, boolean, text, numeric, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_stock_movement_atomic(uuid, uuid, text, numeric, numeric, numeric, date, text, text, boolean, text, numeric, text, text) TO authenticated;

