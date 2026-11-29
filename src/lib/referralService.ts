import { supabase } from './supabase';

const PENDING_REF_STORAGE_KEY = 'rova_pending_referral_v1';

export interface PendingReferralCapture {
  code: string;
  capturedAt: string;
}

export interface ReferralDashboardData {
  referralCode: string;
  referralUrl: string;
  overview: {
    totalReferrals: number;
    registeredReferrals: number;
    paidAndVerifiedReferrals: number;
    pendingPaymentConfirmations: number;
    underReviewReferrals: number;
    totalRewardsEarned: number;
    rewardsAwaitingPayout: number;
    totalRewardsPaid: number;
  };
  history: {
    id: string;
    referredBusiness: string;
    registrationDate: string;
    referralStatus: string;
    paymentStatus: string;
    rewardStatus: string;
    rewardAmount: number;
  }[];
  payouts: {
    id: string;
    amount_naira: number;
    payout_reference: string;
    status: string;
    confirmed_at: string | null;
    created_at: string;
  }[];
}

export function captureReferralCodeFromUrl(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('ref');
    if (!raw) return null;
    const clean = raw.trim().toUpperCase();
    if (!/^ROVA-[A-Z0-9]{6,10}$/.test(clean)) return null;
    const payload: PendingReferralCapture = {
      code: clean,
      capturedAt: new Date().toISOString(),
    };
    localStorage.setItem(PENDING_REF_STORAGE_KEY, JSON.stringify(payload));
    return clean;
  } catch {
    return null;
  }
}

export function getPendingReferralCapture(): PendingReferralCapture | null {
  try {
    const raw = localStorage.getItem(PENDING_REF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingReferralCapture;
    if (!parsed?.code) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingReferralCapture(): void {
  try {
    localStorage.removeItem(PENDING_REF_STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * Permanently attaches a pending referral code to the authenticated user on the backend.
 * Safe to call multiple times (server enforces idempotency and no self-referral).
 */
export async function submitPendingReferralAttribution(explicitCode?: string): Promise<{
  success: boolean;
  error?: string;
}> {
  const pending = explicitCode
    ? { code: explicitCode.trim().toUpperCase(), capturedAt: new Date().toISOString() }
    : getPendingReferralCapture();

  if (!pending?.code) return { success: false };

  try {
    const headers = await getAuthHeaders();
    if (!headers.Authorization) return { success: false };

    const res = await fetch('/api/referrals/attribute', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        referralCode: pending.code,
        capturedAt: pending.capturedAt,
      }),
    });

    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) {
      clearPendingReferralCapture();
      return { success: true };
    }
    // Clear invalid/self-referral codes so we don't retry forever
    if (res.status === 400 || res.status === 404) {
      clearPendingReferralCapture();
    }
    return { success: false, error: json.error };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Attribution request failed' };
  }
}

/**
 * Triggers Layer 1 independent server-side Paystack verification for referral qualification.
 */
export async function verifyReferralPaymentLayer1(reference: string, planKey?: string): Promise<{
  success: boolean;
  error?: string;
  referralOutcome?: any;
}> {
  try {
    const headers = await getAuthHeaders();
    if (!headers.Authorization) return { success: false, error: 'Not authenticated' };

    const res = await fetch('/api/referrals/verify-payment', {
      method: 'POST',
      headers,
      body: JSON.stringify({ reference, planKey }),
    });
    const json = await res.json().catch(() => ({}));
    return {
      success: Boolean(res.ok && json.success),
      error: json.error,
      referralOutcome: json.referralOutcome,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Layer 1 referral verification failed' };
  }
}

export async function fetchReferralDashboard(): Promise<ReferralDashboardData> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/referrals/dashboard', { method: 'GET', headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Failed to load referral dashboard.');
  }
  return json as ReferralDashboardData;
}

export async function fetchAdminReferralConsole(): Promise<any> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/referrals/admin', { method: 'GET', headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Access denied or failed to load admin referrals.');
  }
  return json;
}

export async function runAdminReferralAction(payload: Record<string, any>): Promise<any> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/referrals/admin', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Admin action failed.');
  }
  return json;
}
