// Supabase Edge Function: send-stock-reconciliation-reminders
// Sends scheduled monthly/biweekly/weekly stock-count reminders AND overdue
// stock-count alerts to business owners via BOTH email (Resend) and in-app notifications.
// Strictly deduplicates via public.admin_alert_email_logs.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function computeNextDueDate(setting: {
  frequency: 'monthly' | 'biweekly' | 'weekly';
  day_of_month: number;
  last_count_date: string | null;
}): string {
  const now = new Date();
  if (setting.frequency === 'weekly') {
    const base = setting.last_count_date ? new Date(`${setting.last_count_date}T00:00:00Z`) : now;
    const due = new Date(base.getTime() + 7 * 24 * 60 * 60 * 1000);
    return due.toISOString().slice(0, 10);
  }
  if (setting.frequency === 'biweekly') {
    const base = setting.last_count_date ? new Date(`${setting.last_count_date}T00:00:00Z`) : now;
    const due = new Date(base.getTime() + 14 * 24 * 60 * 60 * 1000);
    return due.toISOString().slice(0, 10);
  }
  // Monthly: use configured day_of_month (1..28)
  const day = Math.min(28, Math.max(1, Number(setting.day_of_month) || 28));
  const candidate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day));
  const lastCount = setting.last_count_date ? new Date(`${setting.last_count_date}T00:00:00Z`) : null;
  if (lastCount && lastCount >= new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))) {
    // Already counted this month -> next month
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, day));
    return nextMonth.toISOString().slice(0, 10);
  }
  return candidate.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendKey = Deno.env.get('RESEND_API_KEY') || '';
    const fromEmail = Deno.env.get('SUPPORT_FROM_EMAIL') || 'RovaFlow Alerts <onboarding@resend.dev>';
    const appOrigin = (Deno.env.get('APP_URL') || 'https://www.rovabusiness.com').replace(/\/$/, '');

    const supabase = createClient(supabaseUrl, serviceKey);
    const body = await req.json().catch(() => ({}));
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();

    let query = supabase
      .from('stock_reconciliation_settings')
      .select('*')
      .eq('enabled', true);

    if (body.ownerId) {
      query = query.eq('owner_id', body.ownerId);
    }

    const { data: settings, error: settingsErr } = await query;
    if (settingsErr) throw settingsErr;

    let remindersSent = 0;
    let overdueSent = 0;

    for (const s of settings || []) {
      const nextDueDate = s.next_due_date || computeNextDueDate(s);
      const dueMs = new Date(`${nextDueDate}T00:00:00Z`).getTime();
      const daysUntilDue = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));

      // Keep next_due_date persisted
      if (!s.next_due_date) {
        await supabase
          .from('stock_reconciliation_settings')
          .update({ next_due_date: nextDueDate, updated_at: new Date().toISOString() })
          .eq('owner_id', s.owner_id);
      }

      const isOverdue = daysUntilDue < 0 && (!s.last_count_date || s.last_count_date < nextDueDate);
      const isDueSoon = daysUntilDue >= 0 && daysUntilDue <= 3 && (!s.last_count_date || s.last_count_date < nextDueDate);

      if (!isOverdue && !isDueSoon) continue;

      const alertType = isOverdue ? 'stock_reconciliation_overdue' : 'stock_reconciliation_reminder';
      const weekBucket = Math.floor(todayMs / (7 * 24 * 60 * 60 * 1000));
      const eventKey = isOverdue
        ? `stock_recon_overdue:${s.owner_id}:${nextDueDate}:w${weekBucket}`
        : `stock_recon_due:${s.owner_id}:${nextDueDate}`;

      const { data: existing } = await supabase
        .from('admin_alert_email_logs')
        .select('id')
        .eq('owner_id', s.owner_id)
        .eq('event_key', eventKey)
        .maybeSingle();

      if (existing) continue;

      const [ownerRes, profileRes] = await Promise.all([
        supabase.auth.admin.getUserById(s.owner_id),
        supabase.from('profiles').select('business_name, full_name').eq('id', s.owner_id).maybeSingle(),
      ]);

      const adminEmail = ownerRes.data?.user?.email || '';
      const businessName = profileRes.data?.business_name || profileRes.data?.full_name || 'Your Business';
      const auditUrl = `${appOrigin}/app/inventory?tab=audit`;

      const title = isOverdue
        ? `Overdue Stock Count — ${businessName}`
        : `Monthly Stock Reconciliation Reminder — ${businessName}`;
      const message = isOverdue
        ? `Your scheduled physical stock count (due ${nextDueDate}) is ${Math.abs(daysUntilDue)} day(s) overdue. Compare physical shelf quantities against RovaFlow records to spot any discrepancies early.`
        : daysUntilDue === 0
        ? `Your ${s.frequency} physical stock count is due today (${nextDueDate}). Perform your count in RovaFlow to verify stock accuracy.`
        : `Your ${s.frequency} physical stock count is due in ${daysUntilDue} day(s) (${nextDueDate}). Prepare to verify physical stock against RovaFlow.`;

      // 1. In-app notification
      if (s.reminder_in_app) {
        await supabase.from('notifications').insert({
          user_id: s.owner_id,
          type: 'stock_audit',
          severity: isOverdue ? 'warning' : 'info',
          title,
          message,
          body: message,
          action_url: '/app/inventory?tab=audit',
          action_label: 'Start Stock Count',
          is_read: false,
        });
      }

      // 2. Email notification via Resend
      let status: 'sent' | 'skipped_no_key' | 'failed' = 'skipped_no_key';
      let errorMessage: string | null = null;

      if (s.reminder_email && adminEmail && resendKey) {
        const html = `
          <div style="font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px;">
            <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
              <div style="background:${isOverdue ? '#991b1b' : '#0f172a'};color:#ffffff;padding:18px 24px;">
                <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${isOverdue ? '#fca5a5' : '#a78bfa'};font-weight:700;">
                  ${isOverdue ? 'Overdue Stock Count' : 'Stock Reconciliation Reminder'}
                </div>
                <h2 style="margin:6px 0 0;font-size:18px;font-weight:700;">${title}</h2>
              </div>
              <div style="padding:20px 24px;">
                <p style="color:#334155;font-size:14px;line-height:1.6;margin:0 0 18px;">${message}</p>
                <a href="${auditUrl}" style="display:inline-block;padding:10px 18px;background:#7c3aed;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">
                  Open Stock Count &amp; Audit
                </a>
                <p style="margin:18px 0 0;color:#64748b;font-size:12px;">
                  You can adjust your reminder schedule anytime under Inventory → Monthly Stock Audit → Reminder Schedule.
                </p>
              </div>
            </div>
          </div>
        `;
        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [adminEmail],
            subject: title,
            html,
            text: `${message}\n\nOpen Stock Count & Audit: ${auditUrl}`,
          }),
        });
        if (emailRes.ok) {
          status = 'sent';
        } else {
          status = 'failed';
          errorMessage = await emailRes.text().catch(() => 'Resend API failed');
        }
      }

      await supabase.from('admin_alert_email_logs').upsert(
        {
          owner_id: s.owner_id,
          event_key: eventKey,
          alert_type: alertType,
          recipient_email: adminEmail || null,
          subject: title,
          status,
          error_message: errorMessage,
          metadata: { frequency: s.frequency, due_date: nextDueDate, days_until_due: daysUntilDue },
        },
        { onConflict: 'owner_id,event_key', ignoreDuplicates: true }
      );

      await supabase
        .from('stock_reconciliation_settings')
        .update(
          isOverdue
            ? { last_overdue_reminded_at: new Date().toISOString(), updated_at: new Date().toISOString() }
            : { last_reminded_at: new Date().toISOString(), updated_at: new Date().toISOString() }
        )
        .eq('owner_id', s.owner_id);

      if (isOverdue) overdueSent++;
      else remindersSent++;
    }

    return new Response(JSON.stringify({ ok: true, remindersSent, overdueSent }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('send-stock-reconciliation-reminders error:', err);
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
