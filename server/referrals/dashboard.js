import {
  authenticateRequest,
  checkRateLimit,
  generateSecureReferralCode,
  getClientIp,
  getServiceSupabase,
} from './_engine.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabase = getServiceSupabase();
    const { user, error: authErr } = await authenticateRequest(req, supabase);
    if (authErr || !user) {
      return res.status(401).json({ error: authErr || 'Unauthorized' });
    }

    const rl = checkRateLimit(`ref-dash:${user.id}:${getClientIp(req)}`, 40, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Too many requests.' });
    }

    // Ensure user has a unique referral code
    let { data: codeRow } = await supabase
      .from('referral_codes')
      .select('code, is_active')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!codeRow) {
      const candidate = generateSecureReferralCode(6);
      const { data: created } = await supabase
        .from('referral_codes')
        .insert({ user_id: user.id, code: candidate, is_active: true })
        .select('code, is_active')
        .single();
      codeRow = created;
    }

    const [refsRes, rewardsRes, payoutsRes, payoutAcctRes] = await Promise.all([
      supabase
        .from('referrals')
        .select('id, referred_user_id, referred_business_name, status, layer1_verified, layer2_verified, created_at, qualified_at')
        .eq('referrer_user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('referral_rewards')
        .select('id, referral_id, amount_naira, status, paid_at, created_at')
        .eq('referrer_user_id', user.id),
      supabase
        .from('referral_payouts')
        .select('id, amount_naira, payout_reference, status, confirmed_at, created_at')
        .eq('referrer_user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('referral_payout_accounts')
        .select('id, bank_code, bank_name, account_number, account_name, verified_via_paystack, verified_at')
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    const referrals = refsRes.data || [];
    const rewards = rewardsRes.data || [];
    const payouts = payoutsRes.data || [];
    const payoutAccount = payoutAcctRes.error ? null : (payoutAcctRes.data || null);

    // Fetch latest business names for referred users without exposing emails/phones/payment details
    const referredIds = referrals.map((r) => r.referred_user_id).filter(Boolean);
    const businessNameById = new Map();
    if (referredIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, business_name, full_name')
        .in('id', referredIds);
      for (const p of profs || []) {
        businessNameById.set(p.id, p.business_name || p.full_name || 'Rova Business');
      }
    }

    const rewardByRefId = new Map();
    for (const rw of rewards) {
      rewardByRefId.set(rw.referral_id, rw);
    }

    // Strict separation of earned, pending, approved, and paid balances
    const validRewards = rewards.filter((r) => ['pending', 'approved', 'paid'].includes(r.status));
    const totalEarned = validRewards.reduce((s, r) => s + Number(r.amount_naira || 0), 0);
    const awaitingPayout = rewards
      .filter((r) => r.status === 'pending' || r.status === 'approved')
      .reduce((s, r) => s + Number(r.amount_naira || 0), 0);
    const totalPaid = rewards
      .filter((r) => r.status === 'paid')
      .reduce((s, r) => s + Number(r.amount_naira || 0), 0);

    const overview = {
      totalReferrals: referrals.length,
      registeredReferrals: referrals.filter((r) => r.status === 'registered').length,
      paidAndVerifiedReferrals: referrals.filter((r) => ['qualified', 'reward_pending', 'paid'].includes(r.status)).length,
      pendingPaymentConfirmations: referrals.filter((r) => r.status === 'payment_pending').length,
      underReviewReferrals: referrals.filter((r) => r.status === 'under_review').length,
      totalRewardsEarned: totalEarned,
      rewardsAwaitingPayout: awaitingPayout,
      totalRewardsPaid: totalPaid,
    };

    // Sanitized history (zero sensitive payment or personal PII)
    const history = referrals.map((r) => {
      const rw = rewardByRefId.get(r.id);
      const paymentStatus =
        r.status === 'reversed' ? 'Reversed'
        : r.status === 'rejected' ? 'Rejected'
        : r.status === 'under_review' ? 'Under Review'
        : (r.layer1_verified && r.layer2_verified) || ['qualified', 'reward_pending', 'paid'].includes(r.status)
          ? 'Verified'
        : r.status === 'payment_pending'
          ? 'Pending Verification'
        : 'Not Paid';

      const rewardStatus = rw
        ? rw.status === 'paid' ? 'Paid'
        : rw.status === 'approved' ? 'Approved'
        : rw.status === 'pending' ? 'Pending'
        : rw.status === 'reversed' ? 'Reversed'
        : 'Rejected'
        : r.status === 'under_review' ? 'Under Review'
        : 'Not qualified';

      const rewardAmount = rw && ['pending', 'approved', 'paid'].includes(rw.status)
        ? Number(rw.amount_naira || 0)
        : 0;

      return {
        id: r.id,
        referredBusiness: businessNameById.get(r.referred_user_id) || r.referred_business_name || 'Rova Business',
        registrationDate: r.created_at,
        referralStatus: r.status,
        layer1Verified: Boolean(r.layer1_verified),
        layer2Verified: Boolean(r.layer2_verified),
        paymentStatus,
        rewardStatus,
        rewardAmount,
      };
    });

    const baseUrl = (process.env.PUBLIC_APP_URL || 'https://www.rovabusiness.com').replace(/\/$/, '');
    const referSubdomainUrl = (process.env.REFERRAL_SUBDOMAIN_URL || 'https://refer.rovabusiness.com').replace(/\/$/, '');

    return res.status(200).json({
      success: true,
      referralCode: codeRow?.code || '',
      referralUrl: codeRow?.code ? `${baseUrl}/signup?ref=${encodeURIComponent(codeRow.code)}` : '',
      shortReferralUrl: codeRow?.code ? `${referSubdomainUrl}/r/${encodeURIComponent(codeRow.code)}` : '',
      overview,
      history,
      payouts,
      payoutAccount,
    });
  } catch (err) {
    console.error('Error in /api/referrals/dashboard:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load referral dashboard.' });
  }
}
