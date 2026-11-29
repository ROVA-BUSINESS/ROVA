import {
  evaluateReferralFraudSignals,
  fetchPaystackTransaction,
  getClientIp,
  getServiceSupabase,
  REQUIRE_DUAL_LAYER_VERIFICATION,
  validateQualifyingPaystackTransaction,
  verifyPaystackSignature,
  writeReferralAuditLog,
} from './_engine.js';

/**
 * LAYER 2: Independent Paystack Webhook Verification Endpoint
 * - Timing-safe HMAC-SHA512 signature validation
 * - Idempotent webhook event recording (payment_webhook_events)
 * - Independently re-fetches transaction from Paystack API (never trusts webhook payload alone)
 * - Handles refunds & chargebacks/disputes by reversing or flagging rewards
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY || '';
  if (!paystackSecretKey) {
    return res.status(500).json({ error: 'PAYSTACK_SECRET_KEY is not configured.' });
  }

  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  const signature = req.headers?.['x-paystack-signature'] || '';

  const signatureValid = verifyPaystackSignature(rawBody, signature, paystackSecretKey);
  const ip = getClientIp(req);

  let event;
  try {
    event = typeof req.body === 'string' ? JSON.parse(rawBody) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }

  const eventType = String(event?.event || 'unknown');
  const data = event?.data || {};
  const reference = String(data?.reference || data?.transaction?.reference || '').trim();
  const paystackEventId = String(event?.id || data?.id || '');
  const eventKey = `${eventType}:${reference || paystackEventId || Date.now()}`;

  const supabase = getServiceSupabase();

  // Reject invalid signatures immediately and log security event
  if (!signatureValid) {
    await writeReferralAuditLog(supabase, {
      actorRole: 'webhook',
      action: 'invalid_webhook_signature_rejected',
      entityType: 'payment_webhook_event',
      entityId: eventKey,
      reason: 'HMAC-SHA512 signature verification failed',
      ipAddress: ip,
    });
    return res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
  }

  // Record webhook idempotently via UNIQUE(event_key)
  const { data: insertedEvent, error: evErr } = await supabase
    .from('payment_webhook_events')
    .insert({
      event_key: eventKey,
      event_type: eventType,
      payment_reference: reference || null,
      paystack_event_id: paystackEventId || null,
      signature_valid: true,
      processed: false,
      payload: { event: eventType, reference, id: data?.id, status: data?.status },
    })
    .select('id')
    .single();

  if (evErr?.code === '23505') {
    // Duplicate webhook delivery — safely acknowledge without re-processing
    return res.status(200).json({ received: true, duplicate: true });
  }

  const webhookRowId = insertedEvent?.id || null;

  try {
    // ── Handle Refunds / Chargebacks / Disputes ───────────────────────────────
    if (
      eventType === 'refund.processed' ||
      eventType === 'charge.dispute.create' ||
      eventType === 'charge.dispute.resolve'
    ) {
      if (reference) {
        await supabase
          .from('subscription_payments')
          .update({
            paystack_status: eventType.startsWith('refund') ? 'refunded' : 'disputed',
            reconciliation_status: eventType.startsWith('refund') ? 'refunded' : 'disputed',
            updated_at: new Date().toISOString(),
          })
          .eq('payment_reference', reference);

        const { data: reward } = await supabase
          .from('referral_rewards')
          .select('*')
          .eq('payment_reference', reference)
          .maybeSingle();

        if (reward) {
          const reversalReason = `Paystack event ${eventType} received for ${reference}`;
          if (reward.status === 'paid') {
            // Already paid out — flag as critical for admin clawback/investigation
            await supabase.from('fraud_flags').insert({
              referral_id: reward.referral_id,
              subscription_payment_id: reward.subscription_payment_id,
              flag_type: 'post_payout_refund_or_dispute',
              severity: 'critical',
              status: 'open',
              details: { eventType, reference, rewardId: reward.id },
            });
            await supabase
              .from('referrals')
              .update({ status: 'under_review', updated_at: new Date().toISOString() })
              .eq('id', reward.referral_id);
          } else {
            // Pending or approved — reverse immediately
            await supabase
              .from('referral_rewards')
              .update({
                status: 'reversed',
                reversal_reason: reversalReason,
                updated_at: new Date().toISOString(),
              })
              .eq('id', reward.id);
            await supabase
              .from('referrals')
              .update({ status: 'reversed', updated_at: new Date().toISOString() })
              .eq('id', reward.referral_id);
          }

          await writeReferralAuditLog(supabase, {
            actorRole: 'webhook',
            action: 'reward_reversed_from_webhook',
            entityType: 'referral_reward',
            entityId: reward.id,
            reason: reversalReason,
            beforeState: { status: reward.status },
            afterState: { status: reward.status === 'paid' ? 'under_review_post_payout' : 'reversed' },
            evidence: { eventType, reference },
            ipAddress: ip,
          });
        }
      }

      if (webhookRowId) {
        await supabase
          .from('payment_webhook_events')
          .update({ processed: true, processing_result: 'reversal_handled', processed_at: new Date().toISOString() })
          .eq('id', webhookRowId);
      }
      return res.status(200).json({ received: true, handled: eventType });
    }

    // ── Only process charge.success for referral qualification ────────────────
    if (eventType !== 'charge.success' || !reference) {
      if (webhookRowId) {
        await supabase
          .from('payment_webhook_events')
          .update({ processed: true, processing_result: 'ignored_event_type', processed_at: new Date().toISOString() })
          .eq('id', webhookRowId);
      }
      return res.status(200).json({ received: true, ignored: true });
    }

    // Ignore invoice instalment payments (only Rova subscriptions qualify)
    if (data?.metadata?.invoice_id || data?.metadata?.invoiceId) {
      if (webhookRowId) {
        await supabase
          .from('payment_webhook_events')
          .update({ processed: true, processing_result: 'ignored_invoice_payment', processed_at: new Date().toISOString() })
          .eq('id', webhookRowId);
      }
      return res.status(200).json({ received: true, ignored: 'invoice_payment' });
    }

    // 1. NEVER trust webhook payload alone: independently verify with Paystack API
    const verifyRes = await fetchPaystackTransaction(reference, paystackSecretKey);
    if (!verifyRes.ok) {
      if (webhookRowId) {
        await supabase
          .from('payment_webhook_events')
          .update({ processed: true, processing_result: `verify_failed:${verifyRes.code}`, processed_at: new Date().toISOString() })
          .eq('id', webhookRowId);
      }
      return res.status(200).json({ received: true, verified: false });
    }

    const txData = verifyRes.data;

    // Resolve user ID from verified Paystack metadata or customer email -> profiles
    let userId = txData.metadata?.userId || txData.metadata?.user_id || null;
    const txEmail = String(txData.customer?.email || '').trim().toLowerCase();
    if (!userId && txEmail) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('id')
        .ilike('email', txEmail)
        .maybeSingle();
      if (prof?.id) userId = prof.id;
    }

    if (!userId) {
      if (webhookRowId) {
        await supabase
          .from('payment_webhook_events')
          .update({ processed: true, processing_result: 'user_not_found', processed_at: new Date().toISOString() })
          .eq('id', webhookRowId);
      }
      return res.status(200).json({ received: true, verified: false, reason: 'user_not_found' });
    }

    // 2. Validate all 10 security rules against the independently fetched Paystack transaction
    const validation = validateQualifyingPaystackTransaction(txData, {
      expectedUserId: userId,
      expectedEmail: txEmail,
    });

    if (!validation.valid) {
      if (webhookRowId) {
        await supabase
          .from('payment_webhook_events')
          .update({
            processed: true,
            processing_result: `validation_failed:${validation.reasons.join(',')}`,
            processed_at: new Date().toISOString(),
          })
          .eq('id', webhookRowId);
      }
      return res.status(200).json({ received: true, qualified: false, reasons: validation.reasons });
    }

    // 3. Upsert Layer 2 verified subscription_payments record
    const { data: existingPay } = await supabase
      .from('subscription_payments')
      .select('*')
      .eq('payment_reference', reference)
      .maybeSingle();

    let paymentRow = existingPay;
    if (!paymentRow) {
      const { data: insertedPay, error: payErr } = await supabase
        .from('subscription_payments')
        .insert({
          user_id: userId,
          payment_reference: reference,
          paystack_transaction_id: txData.id ? String(txData.id) : null,
          plan_key: txData.metadata?.planKey || 'basic_monthly',
          amount_kobo: validation.amountKobo,
          amount_naira: validation.amountNaira,
          currency: validation.currency,
          paystack_status: 'success',
          paystack_domain: validation.domain,
          customer_email: txEmail || null,
          authorization_signature: validation.authorizationSignature,
          layer2_verified: true,
          layer2_verified_at: new Date().toISOString(),
          reconciliation_status: 'matched',
          raw_paystack_response: {
            id: txData.id,
            reference: txData.reference,
            status: txData.status,
            amount: txData.amount,
            currency: txData.currency,
            domain: txData.domain,
            paid_at: txData.paid_at,
          },
        })
        .select('*')
        .single();
      if (payErr) throw payErr;
      paymentRow = insertedPay;
    } else if (!paymentRow.layer2_verified) {
      const { data: updatedPay, error: updErr } = await supabase
        .from('subscription_payments')
        .update({
          layer2_verified: true,
          layer2_verified_at: new Date().toISOString(),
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

    // 4. Shared card fraud check
    let sharedCardAccountsCount = 0;
    if (validation.authorizationSignature) {
      const { data: cardMatches } = await supabase
        .from('subscription_payments')
        .select('user_id')
        .eq('authorization_signature', validation.authorizationSignature)
        .neq('user_id', userId);
      sharedCardAccountsCount = (cardMatches || []).length;
    }
    const fraudEval = evaluateReferralFraudSignals({ sharedCardAccountsCount });

    // 5. Atomically process Layer 2 verification & reward creation
    const { data: rpcResult, error: rpcErr } = await supabase.rpc('process_verified_referral_reward', {
      p_referred_user_id: userId,
      p_subscription_payment_id: paymentRow.id,
      p_payment_reference: reference,
      p_layer: 'layer2',
      p_require_both_layers: REQUIRE_DUAL_LAYER_VERIFICATION,
      p_has_blocking_fraud: fraudEval.requiresReview,
      p_fraud_score: fraudEval.fraudScore,
      p_fraud_reasons: fraudEval.flags.map((f) => f.flag_type),
    });

    if (rpcErr) throw rpcErr;

    if (webhookRowId) {
      await supabase
        .from('payment_webhook_events')
        .update({
          processed: true,
          processing_result: JSON.stringify(rpcResult),
          processed_at: new Date().toISOString(),
        })
        .eq('id', webhookRowId);
    }

    return res.status(200).json({ received: true, verified: true, outcome: rpcResult });
  } catch (err) {
    console.error('Error in /api/referrals/webhook:', err?.message || err);
    if (webhookRowId) {
      await supabase
        .from('payment_webhook_events')
        .update({ processing_result: `error:${err?.message || 'unknown'}` })
        .eq('id', webhookRowId);
    }
    return res.status(500).json({ error: 'Webhook processing error.' });
  }
}
