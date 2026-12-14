-- ============================================================
-- Selar Email-Sync, Overlap Locking, and Admin Monitoring
-- Extends public.selar_orders & adds public.selar_sync_state
-- ============================================================

ALTER TABLE public.selar_orders
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'email',
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'successful',
  ADD COLUMN IF NOT EXISTS reconciliation_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS transaction_timestamp TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processed_timestamp TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS error_details TEXT,
  ADD COLUMN IF NOT EXISTS gmail_message_id TEXT,
  ADD COLUMN IF NOT EXISTS reconciled_by_admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_selar_orders_reconciliation_status
  ON public.selar_orders (reconciliation_status);

CREATE INDEX IF NOT EXISTS idx_selar_orders_payment_status
  ON public.selar_orders (payment_status);

CREATE INDEX IF NOT EXISTS idx_selar_orders_created_at
  ON public.selar_orders (created_at DESC);

CREATE TABLE IF NOT EXISTS public.selar_sync_state (
  id                         TEXT PRIMARY KEY DEFAULT 'default',
  is_running                 BOOLEAN NOT NULL DEFAULT false,
  lock_acquired_at           TIMESTAMPTZ,
  last_sync_started_at       TIMESTAMPTZ,
  last_success_at            TIMESTAMPTZ,
  last_error_at              TIMESTAMPTZ,
  last_error_message         TEXT,
  last_emails_scanned        INTEGER NOT NULL DEFAULT 0,
  last_orders_saved          INTEGER NOT NULL DEFAULT 0,
  merchant_gmail_account_id  UUID,
  merchant_gmail_email       TEXT,
  merchant_refresh_token     TEXT,
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.selar_sync_state
  ADD COLUMN IF NOT EXISTS merchant_gmail_email TEXT,
  ADD COLUMN IF NOT EXISTS merchant_refresh_token TEXT;

INSERT INTO public.selar_sync_state (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.selar_sync_state ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_selar_sync_state_updated_at ON public.selar_sync_state;
CREATE TRIGGER trg_selar_sync_state_updated_at
  BEFORE UPDATE ON public.selar_sync_state
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

