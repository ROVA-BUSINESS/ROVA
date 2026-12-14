-- ============================================================
-- Selar Recurring Subscription Integration
-- Stores verified Selar orders & links them to ROVA users/plans
-- ============================================================

CREATE TABLE IF NOT EXISTS public.selar_orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  selar_order_ref     TEXT UNIQUE NOT NULL,
  selar_product_id    TEXT,
  selar_product_name  TEXT,
  buyer_email         TEXT NOT NULL,
  buyer_name          TEXT,
  plan                TEXT NOT NULL CHECK (plan IN ('basic_monthly', 'business_monthly')),
  amount_naira        NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency            TEXT NOT NULL DEFAULT 'NGN',
  is_recurring        BOOLEAN NOT NULL DEFAULT true,
  status              TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'redeemed', 'refunded', 'cancelled')),
  redeemed_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  redeemed_at         TIMESTAMPTZ,
  raw_payload         JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_selar_orders_buyer_email
  ON public.selar_orders (lower(buyer_email));

CREATE INDEX IF NOT EXISTS idx_selar_orders_status
  ON public.selar_orders (status);

CREATE INDEX IF NOT EXISTS idx_selar_orders_redeemed_user
  ON public.selar_orders (redeemed_by_user_id);

ALTER TABLE public.selar_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own redeemed selar orders" ON public.selar_orders;
CREATE POLICY "Users can view their own redeemed selar orders"
  ON public.selar_orders
  FOR SELECT
  USING ((SELECT auth.uid()) = redeemed_by_user_id);

-- Updated_at trigger
DROP TRIGGER IF EXISTS trg_selar_orders_updated_at ON public.selar_orders;
CREATE TRIGGER trg_selar_orders_updated_at
  BEFORE UPDATE ON public.selar_orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
