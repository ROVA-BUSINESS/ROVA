import {
  authenticateRequest,
  checkRateLimit,
  DEFAULT_ATTRIBUTION_WINDOW_DAYS,
  evaluateReferralFraudSignals,
  getClientIp,
  getServiceSupabase,
  hashIdentifier,
  normalizeEmailCanonical,
  normalizeReferralCode,
  writeReferralAuditLog,
} from './_engine.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabase = getServiceSupabase();
    const { user, error: authErr } = await authenticateRequest(req, supabase);
    if (authErr || !user) {
      return res.status(401).json({ error: authErr || 'Unauthorized' });
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit(`ref-attr:${user.id}:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Rate limit exceeded. Please try again later.' });
    }

    const { referralCode: rawCode, capturedAt } = req.body || {};
    const code = normalizeReferralCode(rawCode);
    if (!code || !/^ROVA-[A-Z0-9]{6,10}$/.test(code)) {
      return res.status(400).json({ error: 'Invalid referral code format.' });
    }

    // Attribution window validation
    if (capturedAt) {
      const capturedDate = new Date(capturedAt);
      if (!Number.isNaN(capturedDate.getTime())) {
        const ageDays = (Date.now() - capturedDate.getTime()) / (1000 * 60 * 60 * 24);
        if (ageDays > DEFAULT_ATTRIBUTION_WINDOW_DAYS) {
          return res.status(400).json({ error: 'Referral attribution window has expired.' });
        }
      }
    }

    // Check if referred user already has a permanent attribution (never allow overwriting)
    const { data: existingRef } = await supabase
      .from('referrals')
      .select('id, referral_code, status')
      .eq('referred_user_id', user.id)
      .maybeSingle();

    if (existingRef) {
      return res.status(200).json({
        success: true,
        alreadyAttributed: true,
        referral: existingRef,
      });
    }

    // Lookup active referral code
    const { data: codeRow } = await supabase
      .from('referral_codes')
      .select('id, user_id, code, is_active')
      .eq('code', code)
      .maybeSingle();

    if (!codeRow || !codeRow.is_active) {
      return res.status(404).json({ error: 'Referral code not found or inactive.' });
    }

    // Hard block self-referral
    if (codeRow.user_id === user.id) {
      await writeReferralAuditLog(supabase, {
        actorUserId: user.id,
        actorRole: 'user',
        action: 'self_referral_blocked',
        entityType: 'referral_code',
        entityId: codeRow.id,
        reason: 'User attempted to use their own referral code',
        ipAddress: ip,
      });
      return res.status(400).json({ error: 'Self-referrals are not permitted.' });
    }

    // Fetch profiles for fraud checks (email alias, phone match, velocity, recreated account)
    const [{ data: referrerProfile }, { data: referredProfile }] = await Promise.all([
      supabase.from('profiles').select('email, phone, business_name').eq('id', codeRow.user_id).maybeSingle(),
      supabase.from('profiles').select('email, phone, business_name, full_name').eq('id', user.id).maybeSingle(),
    ]);

    const referredEmail = referredProfile?.email || user.email || '';
    const referredPhone = referredProfile?.phone || user.user_metadata?.phone || '';
    const emailHash = hashIdentifier(normalizeEmailCanonical(referredEmail));
    const phoneHash = hashIdentifier((referredPhone || '').replace(/\D/g, ''));

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [emailMatchesRes, phoneMatchesRes, velocityRes] = await Promise.all([
      emailHash
        ? supabase.from('referrals').select('id', { count: 'exact', head: true }).eq('referred_email_hash', emailHash)
        : Promise.resolve({ count: 0 }),
      phoneHash
        ? supabase.from('referrals').select('id', { count: 'exact', head: true }).eq('referred_phone_hash', phoneHash)
        : Promise.resolve({ count: 0 }),
      supabase
        .from('referrals')
        .select('id', { count: 'exact', head: true })
        .eq('referrer_user_id', codeRow.user_id)
        .gte('created_at', since24h),
    ]);

    const fraudEval = evaluateReferralFraudSignals({
      referrerUserId: codeRow.user_id,
      referredUserId: user.id,
      referrerEmail: referrerProfile?.email || '',
      referredEmail,
      referrerPhone: referrerProfile?.phone || '',
      referredPhone,
      existingCanonicalEmailMatches: emailMatchesRes.count || 0,
      existingPhoneMatches: phoneMatchesRes.count || 0,
      referrerRecentCount24h: velocityRes.count || 0,
    });

    const expiresAt = new Date(Date.now() + DEFAULT_ATTRIBUTION_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const initialStatus = fraudEval.requiresReview ? 'under_review' : 'registered';

    const { data: inserted, error: insertErr } = await supabase
      .from('referrals')
      .insert({
        referrer_user_id: codeRow.user_id,
        referred_user_id: user.id,
        referral_code: codeRow.code,
        referred_email_hash: emailHash,
        referred_phone_hash: phoneHash,
        referred_business_name: referredProfile?.business_name || referredProfile?.full_name || 'Rova Business',
        status: initialStatus,
        attribution_window_days: DEFAULT_ATTRIBUTION_WINDOW_DAYS,
        attribution_expires_at: expiresAt,
        fraud_score: fraudEval.fraudScore,
        fraud_reasons: fraudEval.flags.map((f) => f.flag_type),
      })
      .select('id, referral_code, status, created_at')
      .single();

    if (insertErr) {
      if (insertErr.code === '23505') {
        return res.status(200).json({ success: true, alreadyAttributed: true });
      }
      throw insertErr;
    }

    // Record individual fraud flags for admin review
    if (fraudEval.flags.length > 0) {
      await supabase.from('fraud_flags').insert(
        fraudEval.flags.map((f) => ({
          referral_id: inserted.id,
          flag_type: f.flag_type,
          severity: f.severity,
          status: 'open',
          details: f.details,
        }))
      );
    }

    await writeReferralAuditLog(supabase, {
      actorUserId: user.id,
      actorRole: 'user',
      action: 'referral_attributed',
      entityType: 'referral',
      entityId: inserted.id,
      afterState: {
        referral_code: codeRow.code,
        status: initialStatus,
        fraud_score: fraudEval.fraudScore,
      },
      ipAddress: ip,
    });

    return res.status(201).json({
      success: true,
      referral: inserted,
      flaggedForReview: fraudEval.requiresReview,
    });
  } catch (err) {
    console.error('Error in /api/referrals/attribute:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record referral attribution.' });
  }
}
