import * as webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

const VAPID_PUBLIC_KEY =
  process.env.VAPID_PUBLIC_KEY ||
  process.env.VITE_VAPID_PUBLIC_KEY ||
  '';

const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';

const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:support@rova.business';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  } catch (e) {
    console.warn('webpush.setVapidDetails warning:', e);
  }
}

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const supabaseUrl =
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://aooujupyoyyvolztbzjt.supabase.co';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';

  const supabase = createClient(supabaseUrl, supabaseKey);

  const body = req.body || {};
  const action = body.action || req.query.action || 'cron_check';

  try {
    // 1. TEST PUSH WITH OPTIONAL DELAY
    if (action === 'test_push') {
      const { userId, delaySeconds = 0, title, body: msgBody } = body;

      if (!userId) {
        return res.status(400).json({ success: false, error: 'Missing userId parameter' });
      }

      if (delaySeconds > 0) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(delaySeconds, 15) * 1000));
      }

      const { data: subs, error: subError } = await supabase
        .from('push_subscriptions')
        .select('*')
        .eq('user_id', userId)
        .neq('is_active', false);

      if (subError) {
        return res.status(500).json({ success: false, error: subError.message });
      }

      if (!subs || subs.length === 0) {
        return res.status(200).json({
          success: false,
          sent: 0,
          message: 'No active push subscription found.',
        });
      }

      const payload = JSON.stringify({
        title: title || 'ROVA Daily Reminder',
        body: msgBody || "Time to record today's transactions and review pending categories.",
        url: '/app/transactions',
        tag: 'rova-reminder',
      });

      let sentCount = 0;
      for (const row of subs) {
        try {
          const pushSubscription = {
            endpoint: row.endpoint,
            keys: { p256dh: row.p256dh, auth: row.auth },
          };
          await webpush.sendNotification(pushSubscription, payload);
          sentCount++;
        } catch (sendErr) {
          if (sendErr.statusCode === 410 || sendErr.statusCode === 404) {
            await supabase.from('push_subscriptions').delete().eq('id', row.id);
          }
        }
      }

      return res.status(200).json({
        success: true,
        sent: sentCount,
        message: `Push delivered to ${sentCount} device(s) successfully!`,
      });
    }

    // 2. DAILY CRON DISPATCHER
    if (action === 'cron_check' || req.method === 'GET') {
      const now = new Date();
      // Nigeria / West Africa is UTC+1
      const watDate = new Date(now.getTime() + 1 * 60 * 60 * 1000);
      const watDateStr = watDate.toISOString().split('T')[0];
      const watHour = watDate.getUTCHours();
      const watMin = watDate.getUTCMinutes();
      const timeStr = `${String(watHour).padStart(2, '0')}:${String(watMin).padStart(2, '0')}`;

      const { data: subs, error: queryErr } = await supabase
        .from('push_subscriptions')
        .select('*')
        .eq('reminder_enabled', true)
        .neq('is_active', false);

      if (queryErr) throw queryErr;

      const results = [];
      const notifiedUsers = new Set();
      for (const sub of subs || []) {
        if (sub.last_pushed_date === watDateStr) continue;

        const [remH, remM] = (sub.reminder_time || '20:00').split(':').map(Number);
        const isDue = watHour > remH || (watHour === remH && watMin >= remM);
        if (!isDue) continue;

        const userId = sub.user_id;
        let shouldAlert = false;
        const reasonParts = [];
        let targetUrl = '/app/transactions';
        let targetLabel = 'View Transactions';

        const in3DaysDate = new Date(watDate.getTime() + 3 * 24 * 60 * 60 * 1000);
        const in3DaysStr = in3DaysDate.toISOString().split('T')[0];

        if (sub.only_if_missing_today) {
          const { count: txCount } = await supabase
            .from('transactions')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId)
            .eq('date', watDateStr);

          if ((txCount || 0) === 0) {
            shouldAlert = true;
            reasonParts.push('No transactions recorded yet today');
          }
        }

        if (sub.check_uncategorized) {
          const { count: uncatCount } = await supabase
            .from('transactions')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId)
            .is('category_id', null);

          if ((uncatCount || 0) > 0) {
            shouldAlert = true;
            reasonParts.push(`${uncatCount} uncategorised transaction(s) waiting`);
          }
        }

        if (sub.check_bills_due !== false) {
          const { data: dueBills } = await supabase
            .from('bills')
            .select('id, due_date, status')
            .eq('user_id', userId)
            .in('status', ['unpaid', 'partially_paid', 'overdue'])
            .lte('due_date', in3DaysStr);

          if (dueBills && dueBills.length > 0) {
            shouldAlert = true;
            const overdueB = dueBills.filter((b) => b.status === 'overdue' || b.due_date < watDateStr).length;
            reasonParts.push(
              overdueB > 0
                ? `${dueBills.length} bill(s) due/overdue (${overdueB} overdue)`
                : `${dueBills.length} bill(s) due soon`
            );
            if (reasonParts.length === 1) {
              targetUrl = '/app/bills';
              targetLabel = 'View Bills';
            }
          }
        }

        if (sub.check_invoices_due !== false) {
          const { data: dueInvoices } = await supabase
            .from('invoices')
            .select('id, due_date, status')
            .eq('user_id', userId)
            .in('status', ['sent', 'unpaid', 'partially_paid', 'overdue'])
            .lte('due_date', in3DaysStr);

          if (dueInvoices && dueInvoices.length > 0) {
            shouldAlert = true;
            const overdueI = dueInvoices.filter((i) => i.status === 'overdue' || i.due_date < watDateStr).length;
            reasonParts.push(
              overdueI > 0
                ? `${dueInvoices.length} invoice(s) due/overdue (${overdueI} overdue)`
                : `${dueInvoices.length} invoice(s) awaiting payment`
            );
            if (reasonParts.length === 1) {
              targetUrl = '/app/invoices';
              targetLabel = 'View Invoices';
            }
          }
        }

        if (!sub.only_if_missing_today && !sub.check_uncategorized && sub.check_bills_due === false && sub.check_invoices_due === false) {
          shouldAlert = true;
        }

        const reason = reasonParts.length > 0
          ? `${reasonParts.join('. ')}.`
          : "Time to record today's transactions, bills, and invoices.";

        if (shouldAlert) {
          try {
            const payload = JSON.stringify({
              title: 'ROVA Daily Reminder',
              body: `It's ${sub.reminder_time} — ${reason}`,
              url: targetUrl,
              tag: 'rova-transaction-reminder',
            });

            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              payload
            );

            await supabase
              .from('push_subscriptions')
              .update({ last_pushed_date: watDateStr, last_pushed_at: new Date().toISOString() })
              .eq('id', sub.id);

            if (!notifiedUsers.has(userId)) {
              notifiedUsers.add(userId);
              await supabase.from('notifications').insert({
                user_id: userId,
                type: 'info',
                severity: 'info',
                title: 'ROVA Daily Reminder',
                body: `It's ${sub.reminder_time} — ${reason}`,
                action_url: targetUrl,
                action_label: targetLabel,
                is_read: false,
                is_dismissed: false,
              });
            }

            results.push({ id: sub.id, userId, status: 'sent' });
          } catch (pushErr) {
            if (pushErr.statusCode === 410 || pushErr.statusCode === 404) {
              await supabase.from('push_subscriptions').delete().eq('id', sub.id);
            }
            results.push({ id: sub.id, userId, status: 'error', error: pushErr.message });
          }
        }
      }

      // Also trigger automatic email bank sync across all connected accounts (non-fatal)
      let bankSyncStatus = 'skipped';
      if (supabaseUrl && supabaseKey) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 20000);
          const syncRes = await fetch(`${supabaseUrl}/functions/v1/email-bank-sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`,
            },
            body: '{}',
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          bankSyncStatus = syncRes.ok ? 'triggered' : `http_${syncRes.status}`;
        } catch (syncErr) {
          bankSyncStatus = `error:${syncErr?.message || 'timeout'}`;
        }

        // Also trigger Selar receipt email sync for automatic renewals
        try {
          const selarCtrl = new AbortController();
          const selarTimeout = setTimeout(() => selarCtrl.abort(), 15000);
          await fetch(`${supabaseUrl}/functions/v1/selar-email-sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify({ action: 'sync' }),
            signal: selarCtrl.signal,
          });
          clearTimeout(selarTimeout);
        } catch {
          // Non-fatal
        }
      }

      return res.status(200).json({ success: true, watTime: timeStr, processed: results.length, bankSyncStatus, results });
    }

    return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message || 'Server error' });
  }
}

