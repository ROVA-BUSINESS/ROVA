import {
  authenticateRequest,
  checkRateLimit,
  evaluateReferralFraudSignals,
  fetchPaystackTransaction,
  getClientIp,
  getServiceSupabase,
  REQUIRE_DUAL_LAYER_VERIFICATION,
  validateQualifyingPaystackTransaction,
  writeReferralAuditLog,
} from './_engine.js';

/**
 * LAYER 1: Independent Server-Side Paystack Verification
 * Never trusts frontend payment success messages or client-supplied amounts.
 */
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
    const rl = checkRateLimit(`ref-verify:${user.id}:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Too many verification requests.' });
    }

    const { reference, planKey = 'basic_monthly' } = req.body || {};
    if (!reference || typeof reference !== 'string' || !reference.trim()) {
      return res.status(400).json({ error: 'Valid Paystack payment reference is required.' });
    }

    const cleanRef = reference.trim();
    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY || '';
    if (!paystackSecretKey) {
      return res.status(500).json({ error: 'Payment verification secret is not configured.' });
    }

    // 1. Independently query Paystack API (never trust frontend payload)
    const verifyRes = await fetchPaystackTransaction(cleanRef, paystackSecretKey);
    if (!verifyRes.ok) {
      await writeReferralAuditLog(supabase, {
        actorUserId: user.id,
        actorRole: 'user',
        action: 'layer1_verification_rejected',
        entityType: 'subscription_payment',
        entityId: cleanRef,
        reason: verifyRes.error,
        ipAddress: ip,
      });
      return res.status(400).json({ success: false, error: verifyRes.error });
    }

    const txData = verifyRes.data;

    // 2. Validate all 10 security rules (status, amount >= ₦3,000, NGN, user ownership, live domain in prod)
    const validation = validateQualifyingPaystackTransaction(txData, {
      expectedUserId: user.id,
      expectedEmail: user.email,
    });

    if (!validation.valid) {
      await writeReferralAuditLog(supabase, {
        actorUserId: user.id,
        actorRole: 'user',
        action: 'layer1_validation_failed',
        entityType: 'subscription_payment',
        entityId: cleanRef,
        reason: validation.reasons.join(', '),
        evidence: {
          amount_kobo: validation.amountKobo,
          currency: validation.currency,
          domain: validation.domain,
        },
        ipAddress: ip,
      });
      return res.status(400).json({
        success: false,
        error: 'Payment does not meet referral qualification criteria.',
        reasons: validation.reasons,
      });
    }

    // 3. Check if payment reference already exists under a DIFFERENT user (replay / reuse attack)
    const { data: existingPay } = await supabase
      .from('subscription_payments')
      .select('*')
      .eq('payment_reference', cleanRef)
      .maybeSingle();

    if (existingPay && existingPay.user_id !== user.id) {
      await writeReferralAuditLog(supabase, {
        actorUserId: user.id,
        actorRole: 'user',
        action: 'payment_reference_hijack_attempt',
        entityType: 'subscription_payment',
        entityId: cleanRef,
        reason: 'User attempted to claim another user payment reference',
        ipAddress: ip,
      });
      return res.status(403).json({ success: false, error: 'Payment reference belongs to another account.' });
    }

    // 4. Upsert verified Layer 1 subscription_payments record
    let paymentRow = existingPay;
    if (!paymentRow) {
      const { data: insertedPay, error: payErr } = await supabase
        .from('subscription_payments')
        .insert({
          user_id: user.id,
          payment_reference: cleanRef,
          paystack_transaction_id: txData.id ? String(txData.id) : null,
          plan_key: planKey,
          amount_kobo: validation.amountKobo,
          amount_naira: validation.amountNaira,
          currency: validation.currency,
          paystack_status: 'success',
          paystack_domain: validation.domain,
          customer_email: txData.customer?.email || user.email || null,
          authorization_signature: validation.authorizationSignature,
          layer1_verified: true,
          layer1_verified_at: new Date().toISOString(),
          reconciliation_status: 'matched',
          raw_paystack_response: {
            id: txData.id,
            reference: txData.reference,
            status: txData.status,
            amount: txData.amount,
            currency: txData.currency,
            domain: txData.domain,
            paid_at: txData.paid_at,
            channel: txData.channel,
          },
        })
        .select('*')
        .single();

      if (payErr) throw payErr;
      paymentRow = insertedPay;
    } else if (!paymentRow.layer1_verified) {
      const { data: updatedPay, error: updErr } = await supabase
        .from('subscription_payments')
        .update({
          layer1_verified: true,
          layer1_verified_at: new Date().toISOString(),
          paystack_status: 'success',
          reconciliation_status: 'matched',
          updated_at: new Date().toISOString(),
        })
        .eq('id', paymentRow.id)
        .select('*')
        .single();

      if (updErr) throw updErr;
      paymentRow = updatedPay;
    }

    // 5. Payment-level fraud check: shared card authorization signature across distinct accounts
    let sharedCardAccountsCount = 0;
    if (validation.authorizationSignature) {
      const { data: cardMatches } = await supabase
        .from('subscription_payments')
        .select('user_id')
        .eq('authorization_signature', validation.authorizationSignature)
        .neq('user_id', user.id);
      sharedCardAccountsCount = (cardMatches || []).length;
    }

    const fraudEval = evaluateReferralFraudSignals({
      sharedCardAccountsCount,
    });

    if (fraudEval.flags.length > 0) {
      const { data: refRow } = await supabase
        .from('referrals')
        .select('id')
        .eq('referred_user_id', user.id)
        .maybeSingle();

      if (refRow) {
        await supabase.from('fraud_flags').insert(
          fraudEval.flags.map((f) => ({
            referral_id: refRow.id,
            subscription_payment_id: paymentRow.id,
            flag_type: f.flag_type,
            severity: f.severity,
            status: 'open',
            details: f.details,
          }))
        );
      }
    }

    // 6. Atomically evaluate dual-layer qualification & create at most ONE ₦1,000 reward
    const { data: rpcResult, error: rpcErr } = await supabase.rpc('process_verified_referral_reward', {
      p_referred_user_id: user.id,
      p_subscription_payment_id: paymentRow.id,
      p_payment_reference: cleanRef,
      p_layer: 'layer1',
      p_require_both_layers: REQUIRE_DUAL_LAYER_VERIFICATION,
      p_has_blocking_fraud: fraudEval.requiresReview,
      p_fraud_score: fraudEval.fraudScore,
      p_fraud_reasons: fraudEval.flags.map((f) => f.flag_type),
    });

    if (rpcErr) throw rpcErr;

    await writeReferralAuditLog(supabase, {
      actorUserId: user.id,
      actorRole: 'system',
      action: 'layer1_payment_verified',
      entityType: 'subscription_payment',
      entityId: paymentRow.id,
      afterState: rpcResult,
      evidence: { payment_reference: cleanRef, amount_naira: validation.amountNaira },
      ipAddress: ip,
    });

    return res.status(200).json({
      success: true,
      layer1Verified: true,
      layer2Verified: Boolean(paymentRow.layer2_verified),
      referralOutcome: rpcResult,
    });
  } catch (err) {
    console.error('Error in /api/referrals/verify-payment:', err?.message || err);
    return res.status(500).json({ success: false, error: 'Server verification error.' });
  }
}
