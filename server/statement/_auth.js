import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://aooujupyoyyvolztbzjt.supabase.co';
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  '';

const DEV_EMAILS = new Set([
  'davidomoniyi33@gmail.com',
  'kola.victor14@gmail.com',
  'admin@rovabusiness.com',
  'support@rovabusiness.com',
]);

export function createAdminSupabase() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false },
  });
}

/**
 * Verifies the caller's Supabase JWT and checks live database subscription / tax-filing payment status.
 * Access rules (enforced strictly on backend):
 *  - Business plan (₦15,000/mo `business_monthly` or ₦500/day `business_daily`, active & unexpired):
 *      -> Financial Records Mode + Personal Income Tax Mode
 *  - Paid ₦5,000 Tax Filing service (`rova_service_payments`):
 *      -> Personal Income Tax Mode
 */
export async function verifyStatementAccess(req) {
  const authHeader = String(req.headers?.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required. Please sign in.' };
  }

  const supabase = createAdminSupabase();
  const { data: userRes, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !userRes?.user) {
    return { ok: false, status: 401, error: 'Invalid or expired session. Please sign in again.' };
  }

  const user = userRes.user;
  const emailLower = String(user.email || '').trim().toLowerCase();

  // Resolve business owner if caller is an active invited staff member
  let effectiveOwnerId = user.id;
  let isStaff = false;
  const { data: staffRow } = await supabase
    .from('team_members')
    .select('owner_id, status')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (staffRow?.owner_id) {
    effectiveOwnerId = staffRow.owner_id;
    isStaff = true;
  }

  // Developer bypass for whitelisted internal testers
  if (DEV_EMAILS.has(emailLower)) {
    return {
      ok: true,
      supabase,
      user,
      effectiveOwnerId,
      isStaff,
      access: {
        allowed: true,
        canUseFinancialRecords: true,
        canUsePitMode: true,
        tier: 'business_monthly',
        hasTaxFilingPayment: true,
        reason: 'Developer access enabled',
      },
    };
  }

  const [subRes, svcRes] = await Promise.all([
    supabase
      .from('rova_subscriptions')
      .select('id, plan, amount, status, access_expires_at, next_payment_date')
      .eq('user_id', effectiveOwnerId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(3),
    supabase
      .from('rova_service_payments')
      .select('id, service_type, amount, payment_status, filing_status')
      .eq('user_id', effectiveOwnerId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const now = Date.now();
  const activeSubs = (subRes.data || []).filter((s) => {
    if (!s.access_expires_at) return true;
    const exp = new Date(s.access_expires_at).getTime();
    return Number.isNaN(exp) || exp > now;
  });

  const businessSub = activeSubs.find(
    (s) => s.plan === 'business_monthly' || s.plan === 'business_daily'
  );

  const hasBusinessPlan = Boolean(businessSub);
  const hasTaxFilingPayment = (svcRes.data || []).some((svc) => {
    const st = String(svc.payment_status || svc.status || '').toLowerCase();
    const sType = String(svc.service_type || '').toLowerCase();
    const amt = Number(svc.amount) || 0;
    const validStatus = st === 'paid' || st === 'completed' || st === 'success' || st === 'active';
    const isTax = sType.includes('tax') || sType === 'tax_filing';
    return validStatus && isTax && amt >= 5000;
  });

  const canUseFinancialRecords = hasBusinessPlan;
  const canUsePitMode = hasBusinessPlan || hasTaxFilingPayment;
  const allowed = canUseFinancialRecords || canUsePitMode;

  return {
    ok: true,
    supabase,
    user,
    effectiveOwnerId,
    isStaff,
    access: {
      allowed,
      canUseFinancialRecords,
      canUsePitMode,
      tier: businessSub?.plan || (activeSubs[0]?.plan ?? null),
      hasTaxFilingPayment,
      reason: allowed
        ? hasBusinessPlan
          ? 'Unlocked via ROVA Business Plan'
          : 'Personal Income Tax Mode unlocked via ₦5,000 Tax Filing payment'
        : 'AI Bank Statement Processing requires ROVA Business (₦15,000/month or ₦500/day) or a ₦5,000 Tax Filing payment.',
    },
  };
}
