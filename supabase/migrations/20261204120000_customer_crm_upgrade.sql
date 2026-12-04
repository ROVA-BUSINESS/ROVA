/*
  # Lightweight Customer CRM Upgrade
  Builds directly on the existing `public.customers` table without duplicating customer records:
  1. Adds `status` column (`active`, `vip`, `inactive`, `lead`) to `public.customers`.
  2. Creates `public.customer_reminders` for follow-up reminders (outstanding balances & inactive customers).
  3. Enables RLS matching existing owner/collaborator access rules.
*/

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'vip', 'inactive', 'lead'));

CREATE TABLE IF NOT EXISTS public.customer_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  reminder_type text NOT NULL DEFAULT 'outstanding_balance'
    CHECK (reminder_type IN ('outstanding_balance', 'inactive_followup', 'general')),
  due_date date NOT NULL,
  note text DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'dismissed')),
  completed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_reminders_user_status_due
  ON public.customer_reminders (user_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_customer_reminders_customer
  ON public.customer_reminders (customer_id);

ALTER TABLE public.customer_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own/collaborator customer reminders" ON public.customer_reminders;
CREATE POLICY "Users manage own/collaborator customer reminders"
  ON public.customer_reminders
  FOR ALL
  TO authenticated
  USING (public.is_owner_or_collaborator(user_id))
  WITH CHECK (public.is_owner_or_collaborator(user_id));
