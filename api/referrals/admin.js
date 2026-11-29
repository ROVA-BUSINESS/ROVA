import {
  authenticateRequest,
  checkRateLimit,
  fetchPaystackTransaction,
  getClientIp,
  getServiceSupabase,
  isPlatformAdminUser,
  reconcilePaymentsAndRewards,
  writeReferralAuditLog,
} from './_engine.js';

/**
 * ADMIN-ONLY REFERRAL MANAGEMENT, PAYOUT & RECONCILIATION API
 * Strictly validates JWT + server-side platform admin email whitelist.
 * Never allows fabricating payment verification without Paystack evidence.
 */
export default async function handler(req, res) {
  try {
    const supabase = getServiceSupabase();
    const { user, error: authErr } = await authenticateRequest(req, supabase);
    if (authErr || !user) {
      return res.status(401).json({ error: authErr || 'Unauthorized' });
    }

    if (!isPlatformAdminUser(user)) {
      await writeReferralAuditLog(supabase, {
        actorUserId: user.id,
        actorRole: 'unauthorized_user',
        action: 'admin_endpoint_access_denied',
        entityType: 'admin_referrals',
        entityId: user.id,
        reason: `Non-admin ${user.email} attempted to access /api/referrals/admin`,
        ipAddress: getClientIp(req),
      });
      return res.status(403).json({ error: 'Forbidden: Platform administrator privileges required.' });
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit(`ref-admin:${user.id}:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Too many admin requests.' });
    }

    // ── GET: Load full admin console data ─────────────────────────────────────
    if (req.method === 'GET') {
      const [refsRes, paysRes, rewardsRes, payoutsRes, flagsRes, logsRes] = await Promise.all([
        supabase.from('referrals').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('subscription_payments').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('referral_rewards').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('referral_payouts').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('fraud_flags').select('*').order('created_at', { ascending: false }).limit(300),
        supabase.from('referral_audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
      ]);

      const referrals = refsRes.data || [];
      const payments = paysRes.data || [];
      const rewards = rewardsRes.data || [];
      const payouts = payoutsRes.data || [];
      const flags = flagsRes.data || [];
      const auditLogs = logsRes.data || [];

      // Enrich with referrer & referred profile names/emails
      const userIds = Array.from(
        new Set([
          ...referrals.map((r) => r.referrer_user_id),
          ...referrals.map((r) => r.referred_user_id),
          ...rewards.map((r) => r.referrer_user_id),
        ].filter(Boolean))
      );

      const profileMap = new Map();
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, business_name, email, phone')
          .in('id', userIds);
        for (const p of profs || []) profileMap.set(p.id, p);
      }

      const paymentById = new Map(payments.map((p) => [p.id, p]));
      const rewardByRefId = new Map(rewards.map((rw) => [rw.referral_id, rw]));
      const flagsByRefId = new Map();
      for (const f of flags) {
        const arr = flagsByRefId.get(f.referral_id) || [];
        arr.push(f);
        flagsByRefId.set(f.referral_id, arr);
      }

      const enrichedReferrals = referrals.map((r) => {
        const referrer = profileMap.get(r.referrer_user_id);
        const referred = profileMap.get(r.referred_user_id);
        const pay = r.subscription_payment_id ? paymentById.get(r.subscription_payment_id) : null;
        const reward = rewardByRefId.get(r.id) || null;
        const refFlags = flagsByRefId.get(r.id) || [];

        return {
          ...r,
          referrerName: referrer?.business_name || referrer?.full_name || referrer?.email || r.referrer_user_id,
          referrerEmail: referrer?.email || '',
          referredBusiness: referred?.business_name || referred?.full_name || r.referred_business_name || 'Rova Business',
          referredEmail: referred?.email || '',
          payment: pay
            ? {
                id: pay.id,
                payment_reference: pay.payment_reference,
                amount_naira: Number(pay.amount_naira || 0),
                currency: pay.currency,
                paystack_status: pay.paystack_status,
                paystack_domain: pay.paystack_domain,
                layer1_verified: pay.layer1_verified,
                layer2_verified: pay.layer2_verified,
                reconciliation_status: pay.reconciliation_status,
              }
            : null,
          reward,
          flags: refFlags,
        };
      });

      // Compute eligible payout balances per referrer (only 'approved' & unpaid rewards)
      const payoutSummaryMap = new Map();
      for (const rw of rewards) {
        const prof = profileMap.get(rw.referrer_user_id);
        const cur = payoutSummaryMap.get(rw.referrer_user_id) || {
          referrer_user_id: rw.referrer_user_id,
          referrerName: prof?.business_name || prof?.full_name || prof?.email || rw.referrer_user_id,
          referrerEmail: prof?.email || '',
          pendingAmount: 0,
          approvedAmount: 0,
          paidAmount: 0,
          approvedRewardIds: [],
        };
        const amt = Number(rw.amount_naira || 0);
        if (rw.status === 'pending') cur.pendingAmount += amt;
        if (rw.status === 'approved' && !rw.payout_id) {
          cur.approvedAmount += amt;
          cur.approvedRewardIds.push(rw.id);
        }
        if (rw.status === 'paid') cur.paidAmount += amt;
        payoutSummaryMap.set(rw.referrer_user_id, cur);
      }

      return res.status(200).json({
        success: true,
        referrals: enrichedReferrals,
        payoutBalances: Array.from(payoutSummaryMap.values()),
        payouts,
        flags,
        auditLogs,
      });
    }

    // ── POST: Privileged Admin Actions ────────────────────────────────────────
    if (req.method === 'POST') {
      const { action } = req.body || {};

      // 1. Approve Reward (requires verified payment evidence + mandatory reason)
      if (action === 'approve_referral') {
        const { referralId, reason } = req.body;
        if (!referralId || !reason || String(reason).trim().length < 5) {
          return res.status(400).json({ error: 'referralId and a clear reason (min 5 chars) are required.' });
        }

        const { data: ref } = await supabase.from('referrals').select('*').eq('id', referralId).maybeSingle();
        if (!ref) return res.status(404).json({ error: 'Referral not found.' });

        // CRITICAL: Admin CANNOT fabricate a successful payment! Must have verified payment evidence.
        if (!ref.subscription_payment_id || !(ref.layer1_verified || ref.layer2_verified)) {
          return res.status(400).json({
            error: 'Cannot approve referral without independently verified Paystack payment evidence.',
          });
        }

        // Ensure reward exists (if it was held in under_review after payment verification)
        let { data: reward } = await supabase
          .from('referral_rewards')
          .select('*')
          .eq('referral_id', ref.id)
          .maybeSingle();

        if (!reward) {
          const { data: createdRw, error: rwErr } = await supabase
            .from('referral_rewards')
            .insert({
              referral_id: ref.id,
              referrer_user_id: ref.referrer_user_id,
              referred_user_id: ref.referred_user_id,
              subscription_payment_id: ref.subscription_payment_id,
              payment_reference: ref.paystack_reference,
              amount_naira: 1000,
              currency: 'NGN',
              status: 'approved',
              approved_by: user.id,
              approved_at: new Date().toISOString(),
            })
            .select('*')
            .single();
          if (rwErr) throw rwErr;
          reward = createdRw;
        } else {
          if (reward.status === 'paid' || reward.status === 'reversed') {
            return res.status(400).json({ error: `Cannot approve reward in "${reward.status}" state.` });
          }
          const { data: updRw, error: updErr } = await supabase
            .from('referral_rewards')
            .update({
              status: 'approved',
              approved_by: user.id,
              approved_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('id', reward.id)
            .select('*')
            .single();
          if (updErr) throw updErr;
          reward = updRw;
        }

        await supabase
          .from('referrals')
          .update({
            status: 'reward_pending',
            review_notes: String(reason).trim(),
            reviewed_by: user.id,
            reviewed_at: new Date().toISOString(),
            qualified_at: ref.qualified_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', ref.id);

        await supabase
          .from('fraud_flags')
          .update({
            status: 'cleared',
            resolved_by: user.id,
            resolved_at: new Date().toISOString(),
            resolution_notes: String(reason).trim(),
          })
          .eq('referral_id', ref.id)
          .eq('status', 'open');

        await writeReferralAuditLog(supabase, {
          actorUserId: user.id,
          actorRole: 'admin',
          action: 'admin_referral_approved',
          entityType: 'referral',
          entityId: ref.id,
          reason: String(reason).trim(),
          beforeState: { status: ref.status },
          afterState: { status: 'reward_pending', reward_status: 'approved', reward_id: reward.id },
          evidence: {
            subscription_payment_id: ref.subscription_payment_id,
            paystack_reference: ref.paystack_reference,
            layer1_verified: ref.layer1_verified,
            layer2_verified: ref.layer2_verified,
          },
          ipAddress: ip,
        });

        return res.status(200).json({ success: true, reward });
      }

      // 2. Reject Referral (requires mandatory reason + immutable audit trail)
      if (action === 'reject_referral') {
        const { referralId, reason } = req.body;
        if (!referralId || !reason || String(reason).trim().length < 5) {
          return res.status(400).json({ error: 'referralId and a clear reason (min 5 chars) are required.' });
        }

        const { data: ref } = await supabase.from('referrals').select('*').eq('id', referralId).maybeSingle();
        if (!ref) return res.status(404).json({ error: 'Referral not found.' });

        await supabase
          .from('referrals')
          .update({
            status: 'rejected',
            review_notes: String(reason).trim(),
            reviewed_by: user.id,
            reviewed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', ref.id);

        await supabase
          .from('referral_rewards')
          .update({ status: 'rejected', reversal_reason: String(reason).trim(), updated_at: new Date().toISOString() })
          .eq('referral_id', ref.id)
          .neq('status', 'paid');

        await supabase
          .from('fraud_flags')
          .update({
            status: 'confirmed_fraud',
            resolved_by: user.id,
            resolved_at: new Date().toISOString(),
            resolution_notes: String(reason).trim(),
          })
          .eq('referral_id', ref.id)
          .eq('status', 'open');

        await writeReferralAuditLog(supabase, {
          actorUserId: user.id,
          actorRole: 'admin',
          action: 'admin_referral_rejected',
          entityType: 'referral',
          entityId: ref.id,
          reason: String(reason).trim(),
          beforeState: { status: ref.status },
          afterState: { status: 'rejected' },
          ipAddress: ip,
        });

        return res.status(200).json({ success: true });
      }

      // 3. Record & Confirm Payout Atomically (prevents double payment)
      if (action === 'record_payout') {
        const { referrerUserId, rewardIds, payoutReference, payoutMethod = 'bank_transfer', notes = '', confirmPaid = true } = req.body;
        if (!referrerUserId || !Array.isArray(rewardIds) || rewardIds.length === 0 || !payoutReference?.trim()) {
          return res.status(400).json({ error: 'referrerUserId, rewardIds[], and payoutReference are required.' });
        }

        const { data: rpcData, error: rpcErr } = await supabase.rpc('record_referral_payout_atomic', {
          p_admin_user_id: user.id,
          p_referrer_user_id: referrerUserId,
          p_reward_ids: rewardIds,
          p_payout_reference: payoutReference.trim(),
          p_payout_method: payoutMethod,
          p_notes: notes.trim(),
          p_confirm_paid: Boolean(confirmPaid),
        });

        if (rpcErr) {
          return res.status(400).json({ error: rpcErr.message || 'Payout failed.' });
        }

        return res.status(200).json({ success: true, payout: rpcData });
      }

      // 4. Run Live Payment Reconciliation against Paystack
      if (action === 'run_reconciliation') {
        const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY || '';
        const [{ data: rovaPayments }, { data: referralRewards }] = await Promise.all([
          supabase.from('subscription_payments').select('*').order('created_at', { ascending: false }).limit(200),
          supabase.from('referral_rewards').select('*').order('created_at', { ascending: false }).limit(200),
        ]);

        const paystackTransactions = [];
        if (paystackSecretKey) {
          for (const rp of (rovaPayments || []).slice(0, 50)) {
            const v = await fetchPaystackTransaction(rp.payment_reference, paystackSecretKey).catch(() => null);
            if (v?.ok && v.data) {
              paystackTransactions.push(v.data);
            }
          }
        }

        const report = reconcilePaymentsAndRewards({
          rovaPayments: rovaPayments || [],
          paystackTransactions,
          referralRewards: referralRewards || [],
        });

        await writeReferralAuditLog(supabase, {
          actorUserId: user.id,
          actorRole: 'admin',
          action: 'reconciliation_run',
          entityType: 'reconciliation',
          entityId: report.checkedAt,
          afterState: report.totals,
          ipAddress: ip,
        });

        return res.status(200).json({ success: true, report });
      }

      return res.status(400).json({ error: `Unsupported admin action: ${action}` });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Error in /api/referrals/admin:', err?.message || err);
    return res.status(500).json({ error: 'Admin referral operation failed.' });
  }
}
