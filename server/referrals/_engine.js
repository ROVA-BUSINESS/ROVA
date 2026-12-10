import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// ── Constants & Configuration ─────────────────────────────────────────────────
export const REFERRAL_REWARD_NAIRA = 1000;
export const MIN_SUBSCRIPTION_AMOUNT_KOBO = 300000; // ₦3,000.00 in kobo
export const REQUIRED_CURRENCY = 'NGN';
export const DEFAULT_ATTRIBUTION_WINDOW_DAYS = Number(process.env.REFERRAL_ATTRIBUTION_WINDOW_DAYS || 30);
export const REQUIRE_DUAL_LAYER_VERIFICATION =
  process.env.REFERRAL_REQUIRE_DUAL_LAYER !== 'false'; // default TRUE

const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // unambiguous chars

const DEFAULT_ADMIN_EMAILS = [
  'kola.victor14@gmail.com',
  'davidomoniyi33@gmail.com',
];

// Sliding-window in-memory rate limiter per key (endpoint + IP/user)
const rateBuckets = new Map();

export function checkRateLimit(key, maxRequests = 20, windowMs = 60_000) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entries = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (entries.length >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.ceil((entries[0] + windowMs - now) / 1000) };
  }
  entries.push(now);
  rateBuckets.set(key, entries);
  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

// ── Supabase Service Role Client (Server-only) ────────────────────────────────
export function getServiceSupabase() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Server configuration error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function authenticateRequest(req, supabase) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const fallbackToken = req.headers?.['x-supabase-auth'] || req.headers?.['X-Supabase-Auth'] || '';
  let jwt = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    jwt = authHeader.slice(7).trim();
  } else if (typeof fallbackToken === 'string' && fallbackToken.trim()) {
    jwt = fallbackToken.trim();
  }
  if (!jwt) {
    return { user: null, error: 'Missing or invalid Authorization header.' };
  }

  const { data, error } = await supabase.auth.getUser(jwt);
  if (error || !data?.user) {
    return { user: null, error: 'Invalid or expired session token.' };
  }
  return { user: data.user, error: null };
}

export function getAdminEmails() {
  const envList = (process.env.REFERRAL_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...envList]));
}

export function isPlatformAdminUser(user) {
  if (!user?.email) return false;
  const email = user.email.trim().toLowerCase();
  return getAdminEmails().includes(email);
}

// ── Secure Referral Code & Fingerprinting ─────────────────────────────────────
export function generateSecureReferralCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += REFERRAL_ALPHABET[bytes[i] % REFERRAL_ALPHABET.length];
  }
  return `ROVA-${out}`;
}

export function normalizeReferralCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase();
}

export function hashIdentifier(value) {
  if (!value || typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  const salt = process.env.REFERRAL_HASH_SALT || 'rova-referral-fingerprint-v1';
  return crypto.createHash('sha256').update(`${salt}:${normalized}`).digest('hex');
}

export function normalizeEmailCanonical(email) {
  if (!email || typeof email !== 'string') return '';
  const clean = email.trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return clean;
  // Strip +aliases and dots for Gmail-family duplicate detection
  const baseLocal = local.split('+')[0];
  const canonicalLocal = (domain === 'gmail.com' || domain === 'googlemail.com')
    ? baseLocal.replace(/\./g, '')
    : baseLocal;
  return `${canonicalLocal}@${domain}`;
}

// ── Timing-Safe Paystack HMAC-SHA512 Verification ───────────────────────────────
export function verifyPaystackSignature(rawBody, signature, secretKey) {
  if (!rawBody || !signature || !secretKey) return false;
  try {
    const expected = crypto
      .createHmac('sha512', secretKey)
      .update(rawBody)
      .digest('hex');
    const sigBuf = Buffer.from(String(signature).trim(), 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

// ── Independent Paystack Server-Side Verification ─────────────────────────────
export async function fetchPaystackTransaction(reference, secretKey) {
  if (!secretKey) {
    throw new Error('PAYSTACK_SECRET_KEY is not configured on the server.');
  }
  if (!reference || typeof reference !== 'string' || reference.trim().length < 4) {
    throw new Error('Invalid payment reference.');
  }
  const cleanRef = reference.trim();
  // Explicitly reject developer bypass / fake references from ever qualifying
  if (cleanRef.toUpperCase().startsWith('DEV_BYPASS') || cleanRef.toUpperCase().startsWith('DEV_AUTO_BYPASS')) {
    return {
      ok: false,
      code: 'bypass_not_eligible',
      error: 'Developer bypass references are not eligible for referral rewards.',
      data: null,
    };
  }

  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.status || !json?.data) {
    return {
      ok: false,
      code: 'paystack_verify_failed',
      error: json?.message || `Paystack verification failed (HTTP ${res.status}).`,
      data: null,
    };
  }

  return { ok: true, code: 'ok', error: null, data: json.data };
}

/**
 * Pure validation of a Paystack transaction against all 10 security rules
 * from Section 3 of the specification.
 */
export function validateQualifyingPaystackTransaction(txData, opts = {}) {
  const {
    expectedUserId,
    expectedEmail,
    minAmountKobo = MIN_SUBSCRIPTION_AMOUNT_KOBO,
    requiredCurrency = REQUIRED_CURRENCY,
    isProduction = process.env.NODE_ENV === 'production' && process.env.ALLOW_PAYSTACK_TEST_MODE !== 'true',
  } = opts;

  const reasons = [];

  if (!txData || typeof txData !== 'object') {
    return { valid: false, reasons: ['missing_paystack_transaction_data'] };
  }

  // Rule 4: Transaction status must be 'success'
  if (String(txData.status || '').toLowerCase() !== 'success') {
    reasons.push(`invalid_status:${txData.status || 'unknown'}`);
  }

  // Rule 5: Amount must be >= required subscription amount (₦3,000 = 300000 kobo)
  const amountKobo = Number(txData.amount || 0);
  if (!Number.isFinite(amountKobo) || amountKobo < minAmountKobo) {
    reasons.push(`insufficient_amount:${amountKobo}<${minAmountKobo}`);
  }

  // Rule 6: Currency must be NGN
  if (String(txData.currency || '').toUpperCase() !== requiredCurrency) {
    reasons.push(`invalid_currency:${txData.currency || 'unknown'}`);
  }

  // Rule 9: Reject test transactions in production
  const domain = String(txData.domain || '').toLowerCase();
  if (isProduction && domain !== 'live') {
    reasons.push(`test_transaction_in_production:${domain || 'unknown'}`);
  }

  // Rule 7: Confirm transaction belongs to the correct Rova user (by metadata.userId OR customer.email)
  const metaUserId = txData.metadata?.userId || txData.metadata?.user_id || null;
  const txEmail = String(txData.customer?.email || '').trim().toLowerCase();
  const targetEmail = String(expectedEmail || '').trim().toLowerCase();

  if (expectedUserId && metaUserId && String(metaUserId) !== String(expectedUserId)) {
    reasons.push('metadata_user_id_mismatch');
  } else if (expectedUserId && !metaUserId && targetEmail && txEmail && txEmail !== targetEmail) {
    reasons.push('customer_email_mismatch');
  } else if (expectedEmail && txEmail && txEmail !== targetEmail && (!metaUserId || String(metaUserId) !== String(expectedUserId))) {
    reasons.push('customer_email_mismatch');
  }

  return {
    valid: reasons.length === 0,
    reasons,
    amountKobo,
    amountNaira: Math.round((amountKobo / 100) * 100) / 100,
    currency: String(txData.currency || '').toUpperCase(),
    domain: domain || 'unknown',
    authorizationSignature: txData.authorization?.signature || null,
  };
}

// ── Fraud Detection Engine (Flags for Admin Review; Never Blindly Auto-Bans) ──
export function evaluateReferralFraudSignals(context) {
  const {
    referrerUserId,
    referredUserId,
    referrerEmail,
    referredEmail,
    referrerPhone,
    referredPhone,
    existingCanonicalEmailMatches = 0,
    existingPhoneMatches = 0,
    referrerRecentCount24h = 0,
    sharedCardAccountsCount = 0,
    previousDeletedAccountMatch = false,
  } = context;

  const flags = [];

  if (referrerUserId && referredUserId && referrerUserId === referredUserId) {
    flags.push({
      flag_type: 'self_referral',
      severity: 'critical',
      blocking: true,
      details: { message: 'Referrer and referred account IDs are identical.' },
    });
  }

  const refCanon = normalizeEmailCanonical(referrerEmail);
  const newCanon = normalizeEmailCanonical(referredEmail);
  if (refCanon && newCanon && refCanon === newCanon) {
    flags.push({
      flag_type: 'email_alias_self_referral',
      severity: 'high',
      blocking: true,
      details: { message: 'Referred email matches canonical referrer email.' },
    });
  }

  if (referrerPhone && referredPhone && referrerPhone.replace(/\D/g, '') === referredPhone.replace(/\D/g, '')) {
    flags.push({
      flag_type: 'shared_phone_with_referrer',
      severity: 'high',
      blocking: true,
      details: { message: 'Referred phone number matches referrer phone number.' },
    });
  }

  if (existingCanonicalEmailMatches > 0 || previousDeletedAccountMatch) {
    flags.push({
      flag_type: 'duplicate_or_recreated_account_email',
      severity: 'high',
      blocking: true,
      details: { matches: existingCanonicalEmailMatches, previousDeletedAccountMatch },
    });
  }

  if (existingPhoneMatches > 0) {
    flags.push({
      flag_type: 'duplicate_referred_phone',
      severity: 'medium',
      blocking: true,
      details: { matches: existingPhoneMatches },
    });
  }

  if (sharedCardAccountsCount > 0) {
    flags.push({
      flag_type: 'shared_payment_instrument',
      severity: 'high',
      blocking: true,
      details: { sharedAccounts: sharedCardAccountsCount },
    });
  }

  if (referrerRecentCount24h >= 10) {
    flags.push({
      flag_type: 'high_referral_velocity_24h',
      severity: 'medium',
      blocking: true,
      details: { count24h: referrerRecentCount24h },
    });
  }

  const score = flags.reduce(
    (s, f) => s + (f.severity === 'critical' ? 100 : f.severity === 'high' ? 60 : 30),
    0
  );

  return {
    flags,
    fraudScore: Math.min(100, score),
    requiresReview: flags.some((f) => f.blocking),
  };
}

// ── Payment Reconciliation Engine ─────────────────────────────────────────────
export function reconcilePaymentsAndRewards({ rovaPayments, paystackTransactions, referralRewards }) {
  const paystackByRef = new Map();
  for (const p of paystackTransactions || []) {
    if (p.reference) paystackByRef.set(p.reference, p);
  }

  const rovaByRef = new Map();
  const duplicateRovaRefs = [];
  for (const r of rovaPayments || []) {
    if (!r.payment_reference) continue;
    if (rovaByRef.has(r.payment_reference)) {
      duplicateRovaRefs.push(r.payment_reference);
    } else {
      rovaByRef.set(r.payment_reference, r);
    }
  }

  const rewardsByRef = new Map();
  const multiClaimRefs = [];
  for (const rw of referralRewards || []) {
    if (!rw.payment_reference) continue;
    const list = rewardsByRef.get(rw.payment_reference) || [];
    list.push(rw);
    rewardsByRef.set(rw.payment_reference, list);
    if (list.length > 1 && !multiClaimRefs.includes(rw.payment_reference)) {
      multiClaimRefs.push(rw.payment_reference);
    }
  }

  const issues = [];

  // 1. Successful Paystack transactions missing from Rova
  for (const [ref, ptx] of paystackByRef.entries()) {
    if (String(ptx.status).toLowerCase() === 'success' && !rovaByRef.has(ref)) {
      issues.push({
        type: 'missing_in_rova',
        severity: 'high',
        payment_reference: ref,
        amount_naira: Number(ptx.amount || 0) / 100,
        details: 'Successful Paystack transaction is missing from Rova subscription_payments.',
      });
    }
  }

  // 2. Check every Rova payment against Paystack
  for (const [ref, rp] of rovaByRef.entries()) {
    const ptx = paystackByRef.get(ref);
    if (!ptx) {
      issues.push({
        type: 'unverified_on_paystack',
        severity: 'critical',
        payment_reference: ref,
        amount_naira: Number(rp.amount_naira || 0),
        details: 'Rova payment record could not be verified on Paystack.',
      });
      continue;
    }

    const pStatus = String(ptx.status || '').toLowerCase();
    if (pStatus === 'reversed' || pStatus === 'refunded' || pStatus === 'disputed') {
      issues.push({
        type: 'refunded_or_disputed',
        severity: 'critical',
        payment_reference: ref,
        amount_naira: Number(rp.amount_naira || 0),
        details: `Paystack transaction status is "${pStatus}". Reward must be reversed/held.`,
      });
    }

    if (Number(ptx.amount || 0) !== Number(rp.amount_kobo || 0)) {
      issues.push({
        type: 'amount_mismatch',
        severity: 'high',
        payment_reference: ref,
        amount_naira: Number(rp.amount_naira || 0),
        details: `Amount mismatch: Rova=${rp.amount_kobo} kobo vs Paystack=${ptx.amount} kobo.`,
      });
    }

    if (String(ptx.currency || '').toUpperCase() !== REQUIRED_CURRENCY) {
      issues.push({
        type: 'currency_mismatch',
        severity: 'high',
        payment_reference: ref,
        amount_naira: Number(rp.amount_naira || 0),
        details: `Currency is ${ptx.currency}, expected ${REQUIRED_CURRENCY}.`,
      });
    }
  }

  // 3. Duplicate references
  for (const ref of duplicateRovaRefs) {
    issues.push({
      type: 'duplicate_reference',
      severity: 'critical',
      payment_reference: ref,
      details: 'Duplicate payment reference detected in Rova records.',
    });
  }

  // 4. Multiple referral claims for a single payment
  for (const ref of multiClaimRefs) {
    issues.push({
      type: 'multiple_referral_claims',
      severity: 'critical',
      payment_reference: ref,
      details: `Payment reference has ${rewardsByRef.get(ref).length} referral reward claims.`,
    });
  }

  return {
    checkedAt: new Date().toISOString(),
    totals: {
      rovaPayments: (rovaPayments || []).length,
      paystackTransactions: (paystackTransactions || []).length,
      referralRewards: (referralRewards || []).length,
      issueCount: issues.length,
    },
    issues,
  };
}

// ── Audit Log Writer ──────────────────────────────────────────────────────────
export async function writeReferralAuditLog(supabase, entry) {
  try {
    await supabase.from('referral_audit_logs').insert({
      actor_user_id: entry.actorUserId || null,
      actor_role: entry.actorRole || 'system',
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: String(entry.entityId),
      reason: entry.reason || '',
      before_state: entry.beforeState || null,
      after_state: entry.afterState || null,
      evidence: entry.evidence || {},
      ip_address: entry.ipAddress || null,
    });
  } catch (err) {
    console.error('Failed to write referral_audit_logs:', err?.message || err);
  }
}
