import {
  authenticateRequest,
  checkRateLimit,
  generateSecureReferralCode,
  getClientIp,
  getServiceSupabase,
  writeReferralAuditLog,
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

    const rl = checkRateLimit(`ref-code:${user.id}:${getClientIp(req)}`, 30, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }

    // Check if user already has a referral code
    const { data: existing } = await supabase
      .from('referral_codes')
      .select('id, code, is_active, created_at')
      .eq('user_id', user.id)
      .maybeSingle();

    const baseUrl = (process.env.PUBLIC_APP_URL || 'https://www.rovabusiness.com').replace(/\/$/, '');
    const referSubdomainUrl = (process.env.REFERRAL_SUBDOMAIN_URL || 'https://refer.rovabusiness.com').replace(/\/$/, '');

    if (existing) {
      return res.status(200).json({
        success: true,
        code: existing.code,
        isActive: existing.is_active,
        referralUrl: `${baseUrl}/signup?ref=${encodeURIComponent(existing.code)}`,
        shortReferralUrl: `${referSubdomainUrl}/r/${encodeURIComponent(existing.code)}`,
      });
    }

    // Generate cryptographically secure unique code (up to 5 collision retries)
    let created = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateSecureReferralCode(6);
      const { data, error } = await supabase
        .from('referral_codes')
        .insert({ user_id: user.id, code: candidate, is_active: true })
        .select('id, code, is_active, created_at')
        .single();

      if (!error && data) {
        created = data;
        break;
      }
      // If race condition created one for this user concurrently, fetch it
      if (error?.code === '23505') {
        const { data: raced } = await supabase
          .from('referral_codes')
          .select('id, code, is_active, created_at')
          .eq('user_id', user.id)
          .maybeSingle();
        if (raced) {
          created = raced;
          break;
        }
      }
    }

    if (!created) {
      return res.status(500).json({ error: 'Failed to generate unique referral code.' });
    }

    await writeReferralAuditLog(supabase, {
      actorUserId: user.id,
      actorRole: 'user',
      action: 'referral_code_generated',
      entityType: 'referral_code',
      entityId: created.id,
      afterState: { code: created.code },
      ipAddress: getClientIp(req),
    });

    return res.status(200).json({
      success: true,
      code: created.code,
      isActive: created.is_active,
      referralUrl: `${baseUrl}/signup?ref=${encodeURIComponent(created.code)}`,
      shortReferralUrl: `${referSubdomainUrl}/r/${encodeURIComponent(created.code)}`,
    });
  } catch (err) {
    console.error('Error in /api/referrals/code:', err?.message || err);
    return res.status(500).json({ error: 'Unable to retrieve referral code.' });
  }
}
