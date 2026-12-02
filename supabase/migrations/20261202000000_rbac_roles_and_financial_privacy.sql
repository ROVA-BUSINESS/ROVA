/*
  # ROVA Staff Roles, Granular Permissions (RBAC) & Financial Privacy System
  - Custom business-scoped staff roles (`staff_roles`)
  - Financial privacy configuration (`business_privacy_settings`)
  - Staff role & individual permission overrides on `team_members`
  - Transaction ownership & soft-deletion columns (`created_by`, `last_edited_by`, `last_edited_at`, `deleted_at`, `deleted_by`)
  - Strict Row-Level Security enforcing business isolation, owner override, and audit-log immutability
*/

-- 1. Custom Staff Roles table
CREATE TABLE IF NOT EXISTS public.staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  description text DEFAULT '',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(owner_id, slug)
);

ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners manage own staff_roles" ON public.staff_roles;
CREATE POLICY "Owners manage own staff_roles"
  ON public.staff_roles
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Staff can read assigned business staff_roles" ON public.staff_roles;
CREATE POLICY "Staff can read assigned business staff_roles"
  ON public.staff_roles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.owner_id = staff_roles.owner_id
        AND tm.member_id = auth.uid()
        AND tm.status = 'active'
    )
  );

-- 2. Business Financial Privacy Settings table
CREATE TABLE IF NOT EXISTS public.business_privacy_settings (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  high_value_threshold numeric(15,2) NOT NULL DEFAULT 500000,
  restricted_display_mode text NOT NULL DEFAULT 'hide' CHECK (restricted_display_mode IN ('hide', 'blur')),
  restrict_fixed_assets boolean NOT NULL DEFAULT true,
  restrict_salaries_payroll boolean NOT NULL DEFAULT true,
  restrict_bank_balances boolean NOT NULL DEFAULT true,
  restrict_high_value_tx boolean NOT NULL DEFAULT true,
  restrict_profit_loss boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.business_privacy_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners manage own privacy settings" ON public.business_privacy_settings;
CREATE POLICY "Owners manage own privacy settings"
  ON public.business_privacy_settings
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Staff can read own business privacy settings" ON public.business_privacy_settings;
CREATE POLICY "Staff can read own business privacy settings"
  ON public.business_privacy_settings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.owner_id = business_privacy_settings.owner_id
        AND tm.member_id = auth.uid()
        AND tm.status = 'active'
    )
  );

-- 3. Extend team_members with role_key, role_id, custom_permissions, is_disabled, full_name
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS role_key text DEFAULT 'cashier',
  ADD COLUMN IF NOT EXISTS role_id uuid REFERENCES public.staff_roles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS custom_permissions jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS is_disabled boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS full_name text DEFAULT '';

-- 4. Extend transactions with ownership & soft-deletion columns
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_edited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_active
  ON public.transactions (user_id, date DESC)
  WHERE deleted_at IS NULL;

-- 5. Server-side permission helper (Owner ALWAYS returns true)
CREATE OR REPLACE FUNCTION public.has_staff_permission(business_owner_id uuid, perm_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tm_rec record;
  role_perms jsonb;
  override_val boolean;
BEGIN
  -- Business owner always retains 100% access
  IF auth.uid() = business_owner_id THEN
    RETURN true;
  END IF;

  SELECT * INTO tm_rec
  FROM public.team_members
  WHERE owner_id = business_owner_id
    AND member_id = auth.uid()
    AND status = 'active'
    AND COALESCE(is_disabled, false) = false
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Check individual override first
  IF tm_rec.custom_permissions IS NOT NULL AND tm_rec.custom_permissions ? perm_key THEN
    override_val := (tm_rec.custom_permissions ->> perm_key)::boolean;
    RETURN COALESCE(override_val, false);
  END IF;

  -- Check custom role permissions if linked
  IF tm_rec.role_id IS NOT NULL THEN
    SELECT permissions INTO role_perms FROM public.staff_roles WHERE id = tm_rec.role_id;
    IF role_perms IS NOT NULL AND role_perms ? perm_key THEN
      RETURN COALESCE((role_perms ->> perm_key)::boolean, false);
    END IF;
  END IF;

  -- Check JSON permissions column fallback
  IF tm_rec.permissions IS NOT NULL AND tm_rec.permissions ? perm_key THEN
    RETURN COALESCE((tm_rec.permissions ->> perm_key)::boolean, false);
  END IF;

  RETURN false;
END;
$$;

-- 6. Audit logs immutability: staff cannot update or delete audit logs
DROP POLICY IF EXISTS "Prevent staff from modifying audit logs" ON public.activity_logs;
CREATE POLICY "Prevent staff from modifying audit logs"
  ON public.activity_logs
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Prevent staff from deleting audit logs" ON public.activity_logs;
CREATE POLICY "Prevent staff from deleting audit logs"
  ON public.activity_logs
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);
