/*
  # Protect Connected Bank Balances from Manual ROVA Transactions
  Connected bank accounts synced via Email (`sync_source = 'email'`) or Mono
  (`sync_source = 'mono'` or `mono_account_id IS NOT NULL`) derive their real
  balance exclusively from bank alert emails (`email-bank-sync`) or Mono's live
  balance API (`mono-sync`).

  This updates `public.update_account_balance_on_transaction()` so manual ROVA
  transactions only auto-adjust manual/cash accounts and NEVER alter synced
  connected bank balances.
*/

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
        UPDATE public.accounts
        SET balance = balance + NEW.amount
        WHERE id = NEW.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      ELSIF NEW.type = 'expense' THEN
        UPDATE public.accounts
        SET balance = balance - NEW.amount
        WHERE id = NEW.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      END IF;
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.account_id IS NOT NULL AND OLD.deleted_at IS NULL THEN
      IF OLD.type = 'income' THEN
        UPDATE public.accounts
        SET balance = balance - OLD.amount
        WHERE id = OLD.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      ELSIF OLD.type = 'expense' THEN
        UPDATE public.accounts
        SET balance = balance + OLD.amount
        WHERE id = OLD.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      END IF;
    END IF;
    RETURN OLD;

  ELSIF TG_OP = 'UPDATE' THEN
    -- Revert old active effect if previously active (manual/cash accounts only)
    IF OLD.account_id IS NOT NULL AND OLD.deleted_at IS NULL THEN
      IF OLD.type = 'income' THEN
        UPDATE public.accounts
        SET balance = balance - OLD.amount
        WHERE id = OLD.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      ELSIF OLD.type = 'expense' THEN
        UPDATE public.accounts
        SET balance = balance + OLD.amount
        WHERE id = OLD.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      END IF;
    END IF;
    -- Apply new active effect if still active (manual/cash accounts only)
    IF NEW.account_id IS NOT NULL AND NEW.deleted_at IS NULL THEN
      IF NEW.type = 'income' THEN
        UPDATE public.accounts
        SET balance = balance + NEW.amount
        WHERE id = NEW.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      ELSIF NEW.type = 'expense' THEN
        UPDATE public.accounts
        SET balance = balance - NEW.amount
        WHERE id = NEW.account_id
          AND COALESCE(sync_source, '') NOT IN ('email', 'mono')
          AND mono_account_id IS NULL;
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;
