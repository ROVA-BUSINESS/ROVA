-- =============================================================================
-- ROVA SECURE REFERRAL SYSTEM MIGRATION
-- Tables:
--   1. referral_codes
--   2. referrals
--   3. subscription_payments
--   4. referral_rewards
--   5. payment_webhook_events
--   6. referral_audit_logs (immutable)
--   7. referral_payouts
--   8. fraud_flags
-- Plus: strict RLS policies & atomic race-safe PostgreSQL RPCs
-- =============================================================================

-- 1. REFERRAL CODES
CREATE TABLE IF NOT EXISTS public.referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^ROVA-[A-Z0-9]{6,10}$'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON public.referral_codes(code);
CREATE INDEX IF NOT EXISTS idx_referral_codes_user_id ON public.referral_codes(user_id);

-- 2. SUBSCRIPTION PAYMENTS (Independent two-layer verified payment ledger)
CREATE TABLE IF NOT EXISTS public.subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  payment_reference TEXT NOT NULL UNIQUE,
  paystack_transaction_id TEXT UNIQUE,
  plan_key TEXT NOT NULL DEFAULT 'basic_monthly',
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo >= 0),
  amount_naira NUMERIC(12, 2) NOT NULL CHECK (amount_naira >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  paystack_status TEXT NOT NULL DEFAULT 'pending',
  paystack_domain TEXT NOT NULL DEFAULT 'live',
  customer_email TEXT,
  authorization_signature TEXT,
  layer1_verified BOOLEAN NOT NULL DEFAULT FALSE,
  layer1_verified_at TIMESTAMPTZ,
  layer2_verified BOOLEAN NOT NULL DEFAULT FALSE,
  layer2_verified_at TIMESTAMPTZ,
  reconciliation_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    reconciliation_status IN (
      'pending',
      'matched',
      'mismatch',
      'missing_in_rova',
      'unverified_on_paystack',
      'refunded',
      'disputed'
    )
  ),
  raw_paystack_response JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sub_payments_user_id ON public.subscription_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_sub_payments_ref ON public.subscription_payments(payment_reference);
CREATE INDEX IF NOT EXISTS idx_sub_payments_recon ON public.subscription_payments(reconciliation_status);
CREATE INDEX IF NOT EXISTS idx_sub_payments_auth_sig ON public.subscription_payments(authorization_signature);

-- 3. REFERRALS (Permanent attribution & lifecycle state)
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  referred_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL REFERENCES public.referral_codes(code) ON DELETE RESTRICT,
  referred_email_hash TEXT,
  referred_phone_hash TEXT,
  referred_business_name TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'registered' CHECK (
    status IN (
      'registered',
      'payment_pending',
      'under_review',
      'qualified',
      'reward_pending',
      'paid',
      'reversed',
      'rejected'
    )
  ),
  attribution_source TEXT NOT NULL DEFAULT 'link',
  attribution_window_days INTEGER NOT NULL DEFAULT 30,
  attribution_expires_at TIMESTAMPTZ,
  subscription_payment_id UUID REFERENCES public.subscription_payments(id) ON DELETE SET NULL,
  paystack_reference TEXT,
  layer1_verified BOOLEAN NOT NULL DEFAULT FALSE,
  layer2_verified BOOLEAN NOT NULL DEFAULT FALSE,
  fraud_score INTEGER NOT NULL DEFAULT 0,
  fraud_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  qualified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_no_self_referral CHECK (referrer_user_id <> referred_user_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_referred ON public.referrals(referred_user_id);
CREATE INDEX IF NOT EXISTS idx_referrals_status ON public.referrals(status);
CREATE INDEX IF NOT EXISTS idx_referrals_code ON public.referrals(referral_code);
CREATE INDEX IF NOT EXISTS idx_referrals_email_hash ON public.referrals(referred_email_hash);
CREATE INDEX IF NOT EXISTS idx_referrals_phone_hash ON public.referrals(referred_phone_hash);

-- 4. REFERRAL PAYOUTS
CREATE TABLE IF NOT EXISTS public.referral_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  amount_naira NUMERIC(12, 2) NOT NULL CHECK (amount_naira > 0),
  currency TEXT NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  payout_reference TEXT NOT NULL UNIQUE,
  payout_method TEXT NOT NULL DEFAULT 'bank_transfer',
  bank_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated', 'confirmed', 'failed')),
  initiated_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  confirmed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_payouts_referrer ON public.referral_payouts(referrer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referral_payouts_status ON public.referral_payouts(status);

-- 5. REFERRAL REWARDS (Exactly one ₦1,000 reward per qualifying referral & payment)
CREATE TABLE IF NOT EXISTS public.referral_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NOT NULL UNIQUE REFERENCES public.referrals(id) ON DELETE RESTRICT,
  referrer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  referred_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  subscription_payment_id UUID NOT NULL UNIQUE REFERENCES public.subscription_payments(id) ON DELETE RESTRICT,
  payment_reference TEXT NOT NULL UNIQUE,
  amount_naira NUMERIC(12, 2) NOT NULL DEFAULT 1000.00 CHECK (amount_naira = 1000.00),
  currency TEXT NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'paid', 'reversed', 'rejected')
  ),
  payout_id UUID REFERENCES public.referral_payouts(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  reversal_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_reward_no_self CHECK (referrer_user_id <> referred_user_id)
);

CREATE INDEX IF NOT EXISTS idx_referral_rewards_referrer ON public.referral_rewards(referrer_user_id, status);
CREATE INDEX IF NOT EXISTS idx_referral_rewards_payout ON public.referral_rewards(payout_id);

-- 6. PAYMENT WEBHOOK EVENTS (Idempotent webhook delivery log)
CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payment_reference TEXT,
  paystack_event_id TEXT,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  processed BOOLEAN NOT NULL DEFAULT FALSE,
  processing_result TEXT DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_ref ON public.payment_webhook_events(payment_reference);
CREATE INDEX IF NOT EXISTS idx_webhook_events_type ON public.payment_webhook_events(event_type);

-- 7. FRAUD FLAGS
CREATE TABLE IF NOT EXISTS public.fraud_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID REFERENCES public.referrals(id) ON DELETE CASCADE,
  subscription_payment_id UUID REFERENCES public.subscription_payments(id) ON DELETE CASCADE,
  flag_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'cleared', 'confirmed_fraud')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fraud_flags_referral ON public.fraud_flags(referral_id, status);
CREATE INDEX IF NOT EXISTS idx_fraud_flags_status ON public.fraud_flags(status, severity);

-- 8. REFERRAL AUDIT LOGS (Append-only immutable trail)
CREATE TABLE IF NOT EXISTS public.referral_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  reason TEXT DEFAULT '',
  before_state JSONB,
  after_state JSONB,
  evidence JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ref_audit_entity ON public.referral_audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_ref_audit_created ON public.referral_audit_logs(created_at DESC);

-- Prevent UPDATE or DELETE on referral_audit_logs (immutability trigger)
CREATE OR REPLACE FUNCTION public.prevent_referral_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'referral_audit_logs is immutable and cannot be updated or deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_referral_audit_immutable ON public.referral_audit_logs;
CREATE TRIGGER trg_referral_audit_immutable
  BEFORE UPDATE OR DELETE ON public.referral_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_referral_audit_mutation();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) — ZERO UNRESTRICTED CLIENT WRITES
-- =============================================================================
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fraud_flags ENABLE ROW LEVEL SECURITY;

-- Users can ONLY read their own referral code
DROP POLICY IF EXISTS "Users read own referral code" ON public.referral_codes;
CREATE POLICY "Users read own referral code"
  ON public.referral_codes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can ONLY read referrals where they are the referrer (never other users' referrals)
DROP POLICY IF EXISTS "Referrers read own referrals" ON public.referrals;
CREATE POLICY "Referrers read own referrals"
  ON public.referrals FOR SELECT
  TO authenticated
  USING (auth.uid() = referrer_user_id);

-- Users can ONLY read their own subscription payments
DROP POLICY IF EXISTS "Users read own subscription payments" ON public.subscription_payments;
CREATE POLICY "Users read own subscription payments"
  ON public.subscription_payments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can ONLY read their own referral rewards (NO INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "Referrers read own referral rewards" ON public.referral_rewards;
CREATE POLICY "Referrers read own referral rewards"
  ON public.referral_rewards FOR SELECT
  TO authenticated
  USING (auth.uid() = referrer_user_id);

-- Users can ONLY read their own referral payouts (NO INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "Referrers read own referral payouts" ON public.referral_payouts;
CREATE POLICY "Referrers read own referral payouts"
  ON public.referral_payouts FOR SELECT
  TO authenticated
  USING (auth.uid() = referrer_user_id);

-- payment_webhook_events, referral_audit_logs, fraud_flags:
-- NO authenticated user policies at all -> ONLY accessible via server-side service_role!

-- =============================================================================
-- ATOMIC RACE-SAFE RPC: PROCESS VERIFIED REFERRAL REWARD
-- Guarantees at most ONE ₦1,000 reward per referral & per payment reference,
-- even under concurrent Layer 1 + Layer 2 arrivals.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.process_verified_referral_reward(
  p_referred_user_id UUID,
  p_subscription_payment_id UUID,
  p_payment_reference TEXT,
  p_layer TEXT, -- 'layer1' | 'layer2'
  p_require_both_layers BOOLEAN DEFAULT TRUE,
  p_has_blocking_fraud BOOLEAN DEFAULT FALSE,
  p_fraud_score INTEGER DEFAULT 0,
  p_fraud_reasons JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref public.referrals%ROWTYPE;
  v_pay public.subscription_payments%ROWTYPE;
  v_existing_reward public.referral_rewards%ROWTYPE;
  v_new_layer1 BOOLEAN;
  v_new_layer2 BOOLEAN;
  v_qualified BOOLEAN;
  v_reward_id UUID;
BEGIN
  -- 1. Lock the referral row for this referred user (prevents race conditions)
  SELECT * INTO v_ref
  FROM public.referrals
  WHERE referred_user_id = p_referred_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'no_referral', 'reward_created', FALSE);
  END IF;

  -- Self-referral guard
  IF v_ref.referrer_user_id = v_ref.referred_user_id THEN
    RETURN jsonb_build_object('status', 'self_referral_rejected', 'reward_created', FALSE);
  END IF;

  -- Do not resurrect rejected or reversed referrals
  IF v_ref.status IN ('rejected', 'reversed', 'paid') THEN
    RETURN jsonb_build_object('status', v_ref.status, 'reward_created', FALSE, 'already_terminal', TRUE);
  END IF;

  -- 2. Lock the subscription payment row
  SELECT * INTO v_pay
  FROM public.subscription_payments
  WHERE id = p_subscription_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription payment not found';
  END IF;

  -- Verify payment ownership, amount >= ₦3,000 (300000 kobo), currency = NGN, status = success
  IF v_pay.user_id <> p_referred_user_id THEN
    RAISE EXCEPTION 'Payment user mismatch';
  END IF;

  IF v_pay.paystack_status <> 'success' OR v_pay.currency <> 'NGN' OR v_pay.amount_kobo < 300000 THEN
    RETURN jsonb_build_object('status', 'payment_not_qualifying', 'reward_created', FALSE);
  END IF;

  -- 3. Check if a reward already exists for this referral OR this payment reference
  SELECT * INTO v_existing_reward
  FROM public.referral_rewards
  WHERE referral_id = v_ref.id OR payment_reference = p_payment_reference
  LIMIT 1;

  v_new_layer1 := v_ref.layer1_verified OR (p_layer = 'layer1') OR v_pay.layer1_verified;
  v_new_layer2 := v_ref.layer2_verified OR (p_layer = 'layer2') OR v_pay.layer2_verified;

  IF FOUND THEN
    UPDATE public.referrals
    SET
      layer1_verified = v_new_layer1,
      layer2_verified = v_new_layer2,
      updated_at = now()
    WHERE id = v_ref.id;

    RETURN jsonb_build_object(
      'status', v_ref.status,
      'reward_created', FALSE,
      'already_rewarded', TRUE,
      'reward_id', v_existing_reward.id
    );
  END IF;

  -- 4. If fraud flags require review, move to under_review and DO NOT issue reward yet
  IF p_has_blocking_fraud THEN
    UPDATE public.referrals
    SET
      status = 'under_review',
      subscription_payment_id = p_subscription_payment_id,
      paystack_reference = p_payment_reference,
      layer1_verified = v_new_layer1,
      layer2_verified = v_new_layer2,
      fraud_score = GREATEST(v_ref.fraud_score, p_fraud_score),
      fraud_reasons = p_fraud_reasons,
      updated_at = now()
    WHERE id = v_ref.id;

    RETURN jsonb_build_object(
      'status', 'under_review',
      'reward_created', FALSE,
      'flagged_for_review', TRUE
    );
  END IF;

  -- 5. Dual-layer verification gate
  v_qualified := CASE
    WHEN p_require_both_layers THEN (v_new_layer1 AND v_new_layer2)
    ELSE (v_new_layer1 OR v_new_layer2)
  END;

  IF NOT v_qualified THEN
    UPDATE public.referrals
    SET
      status = 'payment_pending',
      subscription_payment_id = p_subscription_payment_id,
      paystack_reference = p_payment_reference,
      layer1_verified = v_new_layer1,
      layer2_verified = v_new_layer2,
      updated_at = now()
    WHERE id = v_ref.id;

    RETURN jsonb_build_object(
      'status', 'payment_pending',
      'reward_created', FALSE,
      'layer1_verified', v_new_layer1,
      'layer2_verified', v_new_layer2
    );
  END IF;

  -- 6. Both layers independently verified -> atomically create exactly ONE ₦1,000 pending reward
  INSERT INTO public.referral_rewards (
    referral_id,
    referrer_user_id,
    referred_user_id,
    subscription_payment_id,
    payment_reference,
    amount_naira,
    currency,
    status
  )
  VALUES (
    v_ref.id,
    v_ref.referrer_user_id,
    v_ref.referred_user_id,
    p_subscription_payment_id,
    p_payment_reference,
    1000.00,
    'NGN',
    'pending'
  )
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_reward_id;

  IF v_reward_id IS NULL THEN
    RETURN jsonb_build_object('status', 'already_rewarded', 'reward_created', FALSE);
  END IF;

  UPDATE public.referrals
  SET
    status = 'reward_pending',
    subscription_payment_id = p_subscription_payment_id,
    paystack_reference = p_payment_reference,
    layer1_verified = v_new_layer1,
    layer2_verified = v_new_layer2,
    qualified_at = COALESCE(v_ref.qualified_at, now()),
    updated_at = now()
  WHERE id = v_ref.id;

  INSERT INTO public.referral_audit_logs (
    actor_role,
    action,
    entity_type,
    entity_id,
    reason,
    after_state,
    evidence
  )
  VALUES (
    'system',
    'reward_created',
    'referral_reward',
    v_reward_id::TEXT,
    'Dual-layer Paystack verification succeeded',
    jsonb_build_object('amount_naira', 1000, 'status', 'pending', 'referral_id', v_ref.id),
    jsonb_build_object(
      'payment_reference', p_payment_reference,
      'layer1_verified', v_new_layer1,
      'layer2_verified', v_new_layer2
    )
  );

  RETURN jsonb_build_object(
    'status', 'reward_pending',
    'reward_created', TRUE,
    'reward_id', v_reward_id,
    'amount_naira', 1000
  );
END;
$$;

-- =============================================================================
-- ATOMIC RPC: RECORD & CONFIRM REFERRAL PAYOUT (PREVENTS DOUBLE PAYOUT)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.record_referral_payout_atomic(
  p_admin_user_id UUID,
  p_referrer_user_id UUID,
  p_reward_ids UUID[],
  p_payout_reference TEXT,
  p_payout_method TEXT DEFAULT 'bank_transfer',
  p_notes TEXT DEFAULT '',
  p_confirm_paid BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total NUMERIC(12, 2);
  v_count INTEGER;
  v_payout_id UUID;
BEGIN
  IF p_reward_ids IS NULL OR array_length(p_reward_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'At least one approved reward ID is required';
  END IF;

  -- Lock eligible approved unpaid rewards for this referrer
  SELECT COALESCE(SUM(amount_naira), 0), COUNT(*)
  INTO v_total, v_count
  FROM public.referral_rewards
  WHERE id = ANY(p_reward_ids)
    AND referrer_user_id = p_referrer_user_id
    AND status = 'approved'
    AND payout_id IS NULL
  FOR UPDATE;

  IF v_count <> array_length(p_reward_ids, 1) OR v_total <= 0 THEN
    RAISE EXCEPTION 'One or more rewards are not approved, already paid, or belong to another referrer';
  END IF;

  INSERT INTO public.referral_payouts (
    referrer_user_id,
    amount_naira,
    currency,
    payout_reference,
    payout_method,
    status,
    initiated_by,
    confirmed_by,
    confirmed_at,
    notes
  )
  VALUES (
    p_referrer_user_id,
    v_total,
    'NGN',
    p_payout_reference,
    p_payout_method,
    CASE WHEN p_confirm_paid THEN 'confirmed' ELSE 'initiated' END,
    p_admin_user_id,
    CASE WHEN p_confirm_paid THEN p_admin_user_id ELSE NULL END,
    CASE WHEN p_confirm_paid THEN now() ELSE NULL END,
    p_notes
  )
  RETURNING id INTO v_payout_id;

  UPDATE public.referral_rewards
  SET
    payout_id = v_payout_id,
    status = CASE WHEN p_confirm_paid THEN 'paid' ELSE status END,
    paid_at = CASE WHEN p_confirm_paid THEN now() ELSE paid_at END,
    updated_at = now()
  WHERE id = ANY(p_reward_ids);

  IF p_confirm_paid THEN
    UPDATE public.referrals r
    SET status = 'paid', updated_at = now()
    FROM public.referral_rewards rw
    WHERE rw.referral_id = r.id
      AND rw.id = ANY(p_reward_ids);
  END IF;

  INSERT INTO public.referral_audit_logs (
    actor_user_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    reason,
    after_state,
    evidence
  )
  VALUES (
    p_admin_user_id,
    'admin',
    CASE WHEN p_confirm_paid THEN 'payout_confirmed' ELSE 'payout_initiated' END,
    'referral_payout',
    v_payout_id::TEXT,
    COALESCE(NULLIF(p_notes, ''), 'Admin recorded referral payout'),
    jsonb_build_object(
      'referrer_user_id', p_referrer_user_id,
      'amount_naira', v_total,
      'reward_count', v_count,
      'status', CASE WHEN p_confirm_paid THEN 'confirmed' ELSE 'initiated' END
    ),
    jsonb_build_object('payout_reference', p_payout_reference, 'reward_ids', p_reward_ids)
  );

  RETURN jsonb_build_object(
    'payout_id', v_payout_id,
    'amount_naira', v_total,
    'reward_count', v_count,
    'status', CASE WHEN p_confirm_paid THEN 'confirmed' ELSE 'initiated' END
  );
END;
$$;
