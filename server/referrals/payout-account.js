import {
  authenticateRequest,
  checkRateLimit,
  getClientIp,
  getServiceSupabase,
  writeReferralAuditLog,
} from './_engine.js';

const FALLBACK_NG_BANKS = [
  { code: '044', name: 'Access Bank' },
  { code: '058', name: 'Guaranty Trust Bank' },
  { code: '057', name: 'Zenith Bank' },
  { code: '033', name: 'United Bank For Africa' },
  { code: '011', name: 'First Bank of Nigeria' },
  { code: '214', name: 'First City Monument Bank' },
  { code: '070', name: 'Fidelity Bank' },
  { code: '232', name: 'Sterling Bank' },
  { code: '221', name: 'Stanbic IBTC Bank' },
  { code: '035', name: 'Wema Bank' },
  { code: '50211', name: 'Kuda Bank' },
  { code: '999992', name: 'OPay Digital Services Limited (OPay)' },
  { code: '999991', name: 'PalmPay' },
  { code: '50515', name: 'Moniepoint MFB' },
];

let cachedBanks = null;
let cachedBanksAt = 0;

async function fetchNigerianBanks(secretKey) {
  if (cachedBanks && Date.now() - cachedBanksAt < 30 * 60_000) {
    return cachedBanks;
  }
  if (!secretKey) return FALLBACK_NG_BANKS;
  try {
    const resp = await fetch('https://api.paystack.co/bank?country=nigeria&perPage=100', {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    const json = await resp.json().catch(() => ({}));
    if (resp.ok && json.status && Array.isArray(json.data) && json.data.length > 0) {
      cachedBanks = json.data
        .filter((b) => b.active !== false && b.code && b.name)
        .map((b) => ({ code: String(b.code), name: String(b.name) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      cachedBanksAt = Date.now();
      return cachedBanks;
    }
  } catch {
    // fallback below
  }
  return FALLBACK_NG_BANKS;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabase = getServiceSupabase();
    const { user, error: authErr } = await authenticateRequest(req, supabase);
    if (authErr || !user) {
      return res.status(401).json({ error: authErr || 'Unauthorized' });
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit(`ref-payout-acct:${user.id}:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    }

    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY || '';

    if (req.method === 'GET') {
      const [banks, acctRes] = await Promise.all([
        fetchNigerianBanks(paystackSecretKey),
        supabase
          .from('referral_payout_accounts')
          .select('id, bank_code, bank_name, account_number, account_name, verified_via_paystack, verified_at, updated_at')
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);

      return res.status(200).json({
        success: true,
        banks,
        payoutAccount: acctRes.error ? null : (acctRes.data || null),
      });
    }

    // POST: Verify NUBAN with Paystack Bank Resolve API & save
    const { bankCode, bankName, accountNumber } = req.body || {};
    const cleanBankCode = String(bankCode || '').trim();
    const cleanAccountNumber = String(accountNumber || '').replace(/\D/g, '');
    const cleanBankName = String(bankName || '').trim();

    if (!cleanBankCode) {
      return res.status(400).json({ error: 'Please select a bank.' });
    }
    if (!/^[0-9]{10}$/.test(cleanAccountNumber)) {
      return res.status(400).json({ error: 'Account number must be a valid 10-digit NUBAN.' });
    }
    if (!paystackSecretKey) {
      return res.status(500).json({ error: 'Paystack verification is not configured on the server.' });
    }

    const resolveUrl = `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(cleanAccountNumber)}&bank_code=${encodeURIComponent(cleanBankCode)}`;
    const psResp = await fetch(resolveUrl, {
      headers: { Authorization: `Bearer ${paystackSecretKey}` },
    });
    const psJson = await psResp.json().catch(() => ({}));

    if (!psResp.ok || !psJson.status || !psJson.data?.account_name) {
      return res.status(400).json({
        error: psJson.message || 'Could not verify this bank account via Paystack. Please check the account number and bank.',
      });
    }

    const resolvedName = String(psJson.data.account_name).trim();
    const nowIso = new Date().toISOString();

    const { data: saved, error: saveErr } = await supabase
      .from('referral_payout_accounts')
      .upsert(
        {
          user_id: user.id,
          bank_code: cleanBankCode,
          bank_name: cleanBankName || cleanBankCode,
          account_number: cleanAccountNumber,
          account_name: resolvedName,
          verified_via_paystack: true,
          verified_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
      .select('id, bank_code, bank_name, account_number, account_name, verified_via_paystack, verified_at, updated_at')
      .single();

    if (saveErr) {
      console.error('Failed to save verified payout account:', saveErr);
      return res.status(500).json({ error: 'Account verified via Paystack, but failed to save. Ensure latest DB migration is applied.' });
    }

    await writeReferralAuditLog(supabase, {
      actorUserId: user.id,
      actorRole: 'user',
      action: 'payout_account_verified_paystack',
      entityType: 'referral_payout_account',
      entityId: saved.id,
      afterState: {
        bank_code: saved.bank_code,
        bank_name: saved.bank_name,
        account_number_last4: cleanAccountNumber.slice(-4),
        account_name: resolvedName,
      },
      ipAddress: ip,
    });

    return res.status(200).json({
      success: true,
      payoutAccount: saved,
    });
  } catch (err) {
    console.error('Error in /api/referrals/payout-account:', err?.message || err);
    return res.status(500).json({ error: 'Unable to verify payout bank account right now.' });
  }
}

