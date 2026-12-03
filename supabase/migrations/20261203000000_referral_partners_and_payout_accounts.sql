/*
  # ROVA Standalone Referral Partners & Paystack Payout Account Verification
  1. Adds `profiles.account_type` ('business' | 'referral_partner') so standalone
     partners on `refer.rovabusiness.com` do not need a ROVA business workspace
     or paid subscription to own a referral code and track verified signups.
  2. Creates `public.referral_payout_accounts` to store Paystack-verified Nigerian
     bank payout accounts per referrer with `(SELECT auth.uid()) = user_id` RLS.
*/

-- 1. Account type discriminator on profiles (idempotent)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type TEXT NOT NULL DEFAULT 'business';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_account_type_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_account_type_check
      CHECK (account_type IN ('business', 'referral_partner'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_account_type
  ON public.profiles (account_type);

-- 2. Verified Paystack payout bank accounts for referrers & standalone partners
CREATE TABLE IF NOT EXISTS public.referral_payout_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  bank_code TEXT NOT NULL,
  bank_name TEXT NOT NULL DEFAULT '',
  account_number TEXT NOT NULL CHECK (account_number ~ '^[0-9]{10}$'),
  account_name TEXT NOT NULL DEFAULT '',
  paystack_recipient_code TEXT,
  verified_via_paystack BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_payout_accounts_user
  ON public.referral_payout_accounts (user_id);

ALTER TABLE public.referral_payout_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own referral payout account" ON public.referral_payout_accounts;
CREATE POLICY "Users can view own referral payout account"
  ON public.referral_payout_accounts
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own referral payout account" ON public.referral_payout_accounts;
CREATE POLICY "Users can insert own referral payout account"
  ON public.referral_payout_accounts
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own referral payout account" ON public.referral_payout_accounts;
CREATE POLICY "Users can update own referral payout account"
  ON public.referral_payout_accounts
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

