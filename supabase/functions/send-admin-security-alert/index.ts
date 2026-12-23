// Supabase Edge Function: send-admin-security-alert
// Automatically emails the business administrator on:
//   - inventory_change (staff created/updated/edited prices/adjusted/deleted items)
//   - transaction_deleted (staff deleted/cancelled/reversed a transaction)
//   - stock_discrepancy (physical count differed from expected quantity)
// Strictly deduplicates via public.admin_alert_email_logs (owner_id, event_key).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNgn(amount: unknown): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  return `₦${num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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

    const {
      ownerId,
      alertType,
      eventKey,
      staffUserId,
      staffEmail,
      staffName,
      entityId,
      entityLabel,
      changeType,
      previousValue,
      newValue,
      details,
      transactionRef,
      transactionAmount,
      transactionDate,
      actionTimestamp,
      reason,
      linkPath,
      expectedQuantity,
      countedQuantity,
      discrepancy,
      countDate,
    } = body;

    if (!ownerId || !alertType) {
      return new Response(JSON.stringify({ ok: false, error: 'Missing ownerId or alertType' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const allowedTypes = new Set(['inventory_change', 'transaction_deleted', 'stock_discrepancy']);
    if (!allowedTypes.has(alertType)) {
      return new Response(JSON.stringify({ ok: false, error: `Unsupported alertType: ${alertType}` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const dedupeKey = String(
      eventKey || `${alertType}:${entityId || 'none'}:${actionTimestamp || new Date().toISOString().slice(0, 16)}`
    );

    // 1. Check deduplication log first
    const { data: existingLog } = await supabase
      .from('admin_alert_email_logs')
      .select('id, status')
      .eq('owner_id', ownerId)
      .eq('event_key', dedupeKey)
      .maybeSingle();

    if (existingLog) {
      return new Response(JSON.stringify({ ok: true, deduplicated: true, logId: existingLog.id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. Resolve the EXACT business administrator email and business name for ownerId
    const [ownerUserRes, profileRes] = await Promise.all([
      supabase.auth.admin.getUserById(ownerId),
      supabase.from('profiles').select('business_name, full_name').eq('id', ownerId).maybeSingle(),
    ]);

    const adminEmail = ownerUserRes.data?.user?.email || '';
    const businessName =
      profileRes.data?.business_name || profileRes.data?.full_name || 'Your Business';

    // 3. Resolve staff member display name
    let resolvedStaffName = staffName || '';
    if (!resolvedStaffName && staffUserId) {
      const { data: tm } = await supabase
        .from('team_members')
        .select('name, email')
        .eq('owner_id', ownerId)
        .eq('member_id', staffUserId)
        .maybeSingle();
      resolvedStaffName = tm?.name || tm?.email || '';
    }
    if (!resolvedStaffName) {
      resolvedStaffName = staffEmail || 'Staff Member';
    }

    const actionTimeIso = actionTimestamp || new Date().toISOString();
    const actionTimeFormatted = new Date(actionTimeIso).toLocaleString('en-NG', {
      timeZone: 'Africa/Lagos',
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const targetUrl = `${appOrigin}${linkPath || (entityId && alertType === 'inventory_change' ? `/app/inventory?item=${entityId}` : alertType === 'stock_discrepancy' ? '/app/inventory?tab=audit' : '/app/transactions')}`;

    let subject = '';
    let heading = '';
    let rows: Array<{ label: string; value: string }> = [];
    let footerNote = 'This automated alert was sent by RovaFlow to keep you informed of activity in your business.';

    if (alertType === 'inventory_change') {
      subject = `[${businessName}] Inventory ${changeType || 'Change'}: ${entityLabel || 'Product'}`;
      heading = `Inventory Change Alert`;
      rows = [
        { label: 'Business', value: businessName },
        { label: 'Staff Member', value: `${resolvedStaffName}${staffEmail && resolvedStaffName !== staffEmail ? ` (${staffEmail})` : ''}` },
        { label: 'Product Affected', value: entityLabel || 'Inventory item' },
        { label: 'Type of Change', value: changeType || 'Inventory update' },
        ...(previousValue !== undefined && previousValue !== null && String(previousValue).trim() !== ''
          ? [{ label: 'Previous Value', value: String(previousValue) }]
          : []),
        ...(newValue !== undefined && newValue !== null && String(newValue).trim() !== ''
          ? [{ label: 'New Value', value: String(newValue) }]
          : []),
        ...(details ? [{ label: 'Details', value: String(details) }] : []),
        { label: 'Date & Time', value: actionTimeFormatted },
      ];
    } else if (alertType === 'transaction_deleted') {
      subject = `[${businessName}] Transaction Deleted/Cancelled: ${transactionRef || entityLabel || 'Alert'}`;
      heading = `Deleted / Cancelled Transaction Alert`;
      rows = [
        { label: 'Business', value: businessName },
        { label: 'Transaction Reference', value: transactionRef || entityId || '—' },
        { label: 'Transaction Amount', value: fmtNgn(transactionAmount) },
        { label: 'Description', value: entityLabel || details || '—' },
        { label: 'Staff Member Responsible', value: `${resolvedStaffName}${staffEmail && resolvedStaffName !== staffEmail ? ` (${staffEmail})` : ''}` },
        { label: 'Transaction Date', value: transactionDate || '—' },
        { label: 'Action Date & Time', value: actionTimeFormatted },
        { label: 'Reason', value: reason || 'No reason provided' },
      ];
      footerNote = 'The original transaction record and its audit trail have been preserved in RovaFlow.';
    } else {
      subject = `[${businessName}] Stock Discrepancy Flagged: ${entityLabel || 'Product'}`;
      heading = `Stock Discrepancy Flagged for Review`;
      rows = [
        { label: 'Business', value: businessName },
        { label: 'Product Affected', value: entityLabel || 'Inventory item' },
        { label: 'Counted By', value: `${resolvedStaffName}${staffEmail && resolvedStaffName !== staffEmail ? ` (${staffEmail})` : ''}` },
        { label: 'Expected Quantity', value: String(expectedQuantity ?? '—') },
        { label: 'Actual Counted Quantity', value: String(countedQuantity ?? '—') },
        { label: 'Difference', value: `${Number(discrepancy) > 0 ? '+' : ''}${discrepancy}` },
        { label: 'Count Date', value: countDate || actionTimeFormatted },
        ...(reason || details ? [{ label: 'Notes', value: String(reason || details) }] : []),
      ];
      footerNote = 'Note: A discrepancy is flagged for review and is NOT automatically classified as theft.';
    }

    const htmlRows = rows
      .map(
        (r) =>
          `<tr>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:38%;vertical-align:top;">${escapeHtml(r.label)}</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:600;vertical-align:top;">${escapeHtml(r.value)}</td>
          </tr>`
      )
      .join('');

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px;">
        <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
          <div style="background:#0f172a;color:#ffffff;padding:18px 24px;">
            <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#a78bfa;font-weight:700;">RovaFlow Security Alert</div>
            <h2 style="margin:6px 0 0;font-size:18px;font-weight:700;">${escapeHtml(heading)}</h2>
          </div>
          <div style="padding:20px 24px;">
            <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
              ${htmlRows}
            </table>
            <div style="margin-top:20px;">
              <a href="${escapeHtml(targetUrl)}" style="display:inline-block;padding:10px 18px;background:#7c3aed;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">
                View in RovaFlow
              </a>
            </div>
            <p style="margin:18px 0 0;color:#64748b;font-size:12px;line-height:1.5;">
              ${escapeHtml(footerNote)}
            </p>
          </div>
        </div>
      </div>
    `;

    const text = [
      heading,
      '',
      ...rows.map((r) => `${r.label}: ${r.value}`),
      '',
      `View in RovaFlow: ${targetUrl}`,
      '',
      footerNote,
    ].join('\n');

    let status: 'sent' | 'skipped_no_key' | 'failed' = 'skipped_no_key';
    let errorMessage: string | null = null;

    if (adminEmail && resendKey) {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [adminEmail],
          subject,
          html,
          text,
        }),
      });
      if (emailRes.ok) {
        status = 'sent';
      } else {
        status = 'failed';
        errorMessage = await emailRes.text().catch(() => 'Resend API failed');
      }
    } else if (!adminEmail) {
      status = 'failed';
      errorMessage = 'Business administrator email not found';
    }

    // 4. Record log for deduplication (ignore duplicate race conflict)
    await supabase.from('admin_alert_email_logs').upsert(
      {
        owner_id: ownerId,
        event_key: dedupeKey,
        alert_type: alertType,
        recipient_email: adminEmail || null,
        subject,
        status,
        error_message: errorMessage,
        metadata: {
          staff_user_id: staffUserId || null,
          staff_email: staffEmail || null,
          entity_id: entityId || null,
          entity_label: entityLabel || null,
          change_type: changeType || null,
        },
      },
      { onConflict: 'owner_id,event_key', ignoreDuplicates: true }
    );

    return new Response(JSON.stringify({ ok: true, status, recipientEmail: adminEmail }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('send-admin-security-alert error:', err);
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
