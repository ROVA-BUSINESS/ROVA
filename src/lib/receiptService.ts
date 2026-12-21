import { supabase, type Receipt, type Profile } from './supabase';
import { formatCurrency, formatDate } from './format';
import {
  getBusinessInitials,
  getInvoiceTemplate,
  type InvoiceTemplateId,
} from './invoiceTemplates';

export type CreateReceiptInput = {
  id?: string;
  receipt_number?: string;
  verification_code?: string;
  existingReceiptNumbers?: string[];
  userId: string;
  transaction_id?: string | null;
  customer_id?: string | null;
  customer_name: string;
  customer_phone?: string;
  customer_email?: string;
  payment_method: string;
  payment_reference?: string;
  description?: string;
  receipt_date?: string;
  created_by?: string;
  items: Array<{
    product_id?: string | null;
    description: string;
    quantity: number;
    unit_price: number;
    discount?: number;
  }>;
};

const pendingReceiptSyncs = new Map<string, Promise<unknown>>();

export function registerReceiptSync(receiptId: string, promise: Promise<unknown>) {
  const tracked = promise.finally(() => {
    if (pendingReceiptSyncs.get(receiptId) === tracked) {
      pendingReceiptSyncs.delete(receiptId);
    }
  });
  pendingReceiptSyncs.set(receiptId, tracked);
  return tracked;
}

export async function waitForReceiptSync(receiptId: string): Promise<void> {
  const pending = pendingReceiptSyncs.get(receiptId);
  if (pending) {
    try {
      await pending;
    } catch {
      // Error is handled by the creator's catch handler
    }
  }
}

export function generateClientReceiptUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function computeNextReceiptNumber(existingNumbers: (string | null | undefined)[]): string {
  let maxNum = 0;
  for (const num of existingNumbers) {
    if (!num) continue;
    const match = num.match(/(?:REC|RCPT)-(\d+)/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  if (maxNum === 0 && existingNumbers.length > 0) {
    maxNum = existingNumbers.length;
  }
  return `REC-${String(maxNum + 1).padStart(3, '0')}`;
}

/**
  Generate next sequential receipt number per user (e.g. REC-001)
*/
export async function getNextReceiptNumber(userId: string): Promise<string> {
  try {
    const { data: allReceipts } = await supabase
      .from('receipts')
      .select('receipt_number')
      .eq('user_id', userId);

    return computeNextReceiptNumber((allReceipts || []).map((r) => r.receipt_number));
  } catch (e) {
    console.warn('getNextReceiptNumber fallback:', e);
    return 'REC-001';
  }
}

export function buildReceiptRecord(
  input: CreateReceiptInput & { id: string; receipt_number: string; verification_code: string }
): Receipt {
  const {
    id,
    receipt_number,
    verification_code,
    userId,
    transaction_id = null,
    customer_id = null,
    customer_name,
    customer_phone = '',
    customer_email = '',
    payment_method = 'Bank Transfer',
    payment_reference = '',
    description = '',
    receipt_date = new Date().toISOString().split('T')[0],
    created_by = 'Admin',
    items = [],
  } = input;

  let subtotal = 0;
  let totalDiscount = 0;

  const preparedItems = items.map((item) => {
    const qty = Number(item.quantity) || 1;
    const price = Number(item.unit_price) || 0;
    const itemDiscount = Number(item.discount) || 0;
    const lineTotal = qty * price - itemDiscount;

    subtotal += qty * price;
    totalDiscount += itemDiscount;

    return {
      id: generateClientReceiptUuid(),
      receipt_id: id,
      product_id: item.product_id || null,
      description: item.description || 'Payment item',
      quantity: qty,
      unit_price: price,
      discount: itemDiscount,
      total: Math.max(0, lineTotal),
    };
  });

  const total = Math.max(0, subtotal - totalDiscount);
  const nowIso = new Date().toISOString();

  return {
    id,
    user_id: userId,
    transaction_id,
    customer_id,
    customer_name: customer_name.trim(),
    customer_phone: customer_phone.trim(),
    customer_email: customer_email.trim(),
    receipt_number,
    amount: total,
    currency: 'NGN',
    payment_method,
    payment_reference: payment_reference.trim(),
    description: description.trim(),
    receipt_date,
    subtotal,
    discount: totalDiscount,
    total,
    status: 'generated',
    verification_code,
    created_by,
    created_at: nowIso,
    updated_at: nowIso,
    items: preparedItems,
  } as Receipt;
}

/**
 * Check if a receipt already exists for an existing transaction ID
 */
export async function checkExistingReceiptForTransaction(userId: string, transactionId: string): Promise<Receipt | null> {
  if (!transactionId) return null;
  const { data } = await supabase
    .from('receipts')
    .select('*, items:receipt_items(*)')
    .eq('user_id', userId)
    .eq('transaction_id', transactionId)
    .neq('status', 'cancelled')
    .maybeSingle();

  return (data as Receipt) || null;
}

/**
 * Create a new payment receipt with line items
 */
export async function createReceipt(input: CreateReceiptInput): Promise<Receipt> {
  if (!input.customer_name || !input.customer_name.trim()) {
    throw new Error('Customer name is required to create a receipt');
  }

  if (!input.items || input.items.length === 0) {
    throw new Error('At least one item is required on a receipt');
  }

  const receiptId = input.id || generateClientReceiptUuid();
  const verification_code =
    input.verification_code ||
    `ROVA-RCPT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

  const receipt_number =
    input.receipt_number ||
    (input.existingReceiptNumbers
      ? computeNextReceiptNumber(input.existingReceiptNumbers)
      : await getNextReceiptNumber(input.userId));

  const record = buildReceiptRecord({
    ...input,
    id: receiptId,
    receipt_number,
    verification_code,
  });

  // 1. Insert receipt header record (skip RETURNING * overhead)
  const { error: receiptErr } = await supabase.from('receipts').insert({
    id: record.id,
    user_id: record.user_id,
    transaction_id: record.transaction_id,
    customer_id: record.customer_id,
    customer_name: record.customer_name,
    customer_phone: record.customer_phone,
    customer_email: record.customer_email,
    receipt_number: record.receipt_number,
    amount: record.amount,
    currency: record.currency,
    payment_method: record.payment_method,
    payment_reference: record.payment_reference,
    description: record.description,
    receipt_date: record.receipt_date,
    subtotal: record.subtotal,
    discount: record.discount,
    total: record.total,
    status: record.status,
    verification_code: record.verification_code,
    created_by: record.created_by,
  });

  if (receiptErr) {
    console.error('Failed to insert receipt:', receiptErr);
    throw new Error(`Receipt creation failed: ${receiptErr.message}`);
  }

  // 2. Insert line items (skip RETURNING * overhead)
  const itemRows = (record.items || []).map((item) => ({
    receipt_id: record.id,
    product_id: item.product_id || null,
    description: item.description,
    quantity: item.quantity,
    unit_price: item.unit_price,
    discount: item.discount,
    total: item.total,
  }));

  if (itemRows.length > 0) {
    const { error: itemsErr } = await supabase.from('receipt_items').insert(itemRows);
    if (itemsErr) {
      console.error('Failed to insert receipt items:', itemsErr);
    }
  }

  return record;
}

/**
 * Fetch receipts for a user/business with optional filtering
 */
export async function getReceipts(
  userId: string,
  options?: {
    search?: string;
    payment_method?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }
): Promise<Receipt[]> {
  let query = supabase
    .from('receipts')
    .select('*, items:receipt_items(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (options?.payment_method && options.payment_method !== 'all') {
    query = query.eq('payment_method', options.payment_method);
  }

  if (options?.status && options.status !== 'all') {
    query = query.eq('status', options.status);
  }

  if (options?.startDate) {
    query = query.gte('receipt_date', options.startDate);
  }

  if (options?.endDate) {
    query = query.lte('receipt_date', options.endDate);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Failed to fetch receipts:', error);
    return [];
  }

  let receipts = (data as Receipt[]) || [];

  if (options?.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    receipts = receipts.filter(
      (r) =>
        r.receipt_number?.toLowerCase().includes(q) ||
        r.customer_name?.toLowerCase().includes(q) ||
        r.customer_phone?.toLowerCase().includes(q) ||
        r.payment_reference?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q)
    );
  }

  return receipts;
}

/**
 * Cancel a receipt (preserving financial audit history)
 */
export async function cancelReceipt(receiptId: string): Promise<boolean> {
  const { error } = await supabase
    .from('receipts')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', receiptId);

  return !error;
}

/**
 * Printable & Mobile PDF Generator for Receipts
 */
export function downloadReceiptPDF(
  receipt: Receipt,
  profile?: Profile | null,
  templateId: InvoiceTemplateId = 'classic-minimal'
) {
  const tpl = getInvoiceTemplate(templateId);
  const isBanner = tpl.headerStyle === 'banner';
  const businessName = profile?.business_name || profile?.full_name || 'ROVA Business';
  const businessPhone = profile?.phone || '';
  const businessLogoUrl = profile?.logo_url || null;
  const initials = getBusinessInitials(businessName);
  const items = receipt.items || [];

  const logoHtml = businessLogoUrl
    ? `<div class="logo-box"><img src="${businessLogoUrl}" alt="${businessName}" /></div>`
    : `<div class="logo-monogram">${initials}</div>`;

  const itemRows = items
    .map(
      (item) => `
    <tr>
      <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#000000;">${item.description}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;text-align:right;color:#111827;">${item.quantity}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;text-align:right;color:#111827;">${formatCurrency(item.unit_price)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;color:#000000;">${formatCurrency(item.total)}</td>
    </tr>
  `
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${receipt.receipt_number}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #000000; background: #ffffff; font-size: 13px; line-height: 1.5; }
    .page { max-width: 720px; margin: 0 auto; background: #ffffff; }
    .top-bar { height: ${tpl.headerStyle === 'split-bar' ? '10px' : '6px'}; background: ${tpl.swatchGradient}; }
    .top-header {
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
      padding: ${isBanner ? '30px 38px' : '30px 38px 22px'};
      background: ${isBanner ? tpl.swatchGradient : '#ffffff'};
      border-bottom: ${isBanner ? `3px solid ${tpl.accent}` : '1.5px solid #d4d4d8'};
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .logo-box {
      width: 52px; height: 52px; border-radius: 10px; background: #ffffff; padding: 3px;
      border: 1.5px solid ${isBanner ? 'rgba(255,255,255,0.4)' : '#d4d4d8'};
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .logo-box img { width: 100%; height: 100%; object-fit: contain; border-radius: 6px; }
    .logo-monogram {
      width: 50px; height: 50px; border-radius: 10px; flex-shrink: 0;
      background: ${isBanner ? 'rgba(255,255,255,0.18)' : '#f4f4f5'};
      border: 1.5px solid ${isBanner ? 'rgba(255,255,255,0.45)' : '#d4d4d8'};
      color: ${isBanner ? '#ffffff' : '#000000'};
      font-size: 18px; font-weight: 900; display: flex; align-items: center; justify-content: center;
    }
    .brand-title { font-size: 24px; font-weight: 900; color: ${isBanner ? tpl.headerText : '#000000'}; letter-spacing: -0.5px; text-transform: uppercase; line-height: 1.1; }
    .brand-sub { font-size: 12px; color: ${isBanner ? tpl.headerSubText : '#374151'}; margin-top: 2px; }
    .badge {
      display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 10.5px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.5px;
      background: ${isBanner ? tpl.badgeBg : '#f4f4f5'};
      color: ${isBanner ? tpl.badgeText : '#000000'};
      border: 1px solid ${isBanner ? tpl.badgeBorder : '#111827'};
    }
    .receipt-num { font-size: 12px; color: ${isBanner ? tpl.headerSubText : '#374151'}; margin-top: 6px; }
    .receipt-num strong { color: ${isBanner ? tpl.headerText : '#000000'}; }
    .body-wrap { padding: 26px 38px 38px; }
    .receipt-title-box { text-align: center; margin-bottom: 22px; padding: 10px; background: #fafafa; border-radius: 8px; border: 1px solid #e5e7eb; }
    .receipt-title { font-size: 15px; font-weight: 800; letter-spacing: 1px; color: #000000; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 12px; color: #111827; }
    .info-card { padding: 12px 14px; background: #fafafa; border-radius: 8px; border: 1px solid #e5e7eb; }
    .info-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: #4b5563; margin-bottom: 4px; }
    .info-val { font-size: 14px; font-weight: 700; color: #000000; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; border-radius: 6px; overflow: hidden; }
    th { background: ${tpl.tableHeaderBg}; padding: 10px 12px; text-align: left; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: ${tpl.tableHeaderText}; border-bottom: 1.5px solid #d4d4d8; }
    .totals { margin-left: auto; width: 270px; font-size: 13px; color: #111827; }
    .totals-row { display: flex; justify-content: space-between; padding: 5px 0; color: #374151; }
    .totals-row span:last-child { font-weight: 600; color: #000000; }
    .totals-row.grand { font-size: 16px; font-weight: 900; color: #000000; border-top: 2px solid #000000; padding-top: 8px; margin-top: 6px; }
    .totals-row.grand span:last-child { color: #000000; font-weight: 900; }
    .footer { margin-top: 36px; text-align: center; font-size: 11px; color: #4b5563; border-top: 1px solid #e5e7eb; padding-top: 16px; }
    @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="page">
    ${!isBanner ? '<div class="top-bar"></div>' : ''}
    <div class="top-header">
      <div class="brand">
        ${logoHtml}
        <div>
          <div class="brand-title">${businessName}</div>
          ${businessPhone ? `<div class="brand-sub">Tel: ${businessPhone}</div>` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <span class="badge">Payment Received</span>
        <div class="receipt-num">No: <strong>${receipt.receipt_number}</strong></div>
      </div>
    </div>

    <div class="body-wrap">
      <div class="receipt-title-box">
        <div class="receipt-title">OFFICIAL PAYMENT RECEIPT</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="info-label">Received From (Customer)</div>
          <div class="info-val">${receipt.customer_name}</div>
          ${receipt.customer_phone ? `<div style="color:#374151;margin-top:2px;">${receipt.customer_phone}</div>` : ''}
          ${receipt.customer_email ? `<div style="color:#374151;">${receipt.customer_email}</div>` : ''}
        </div>
        <div class="info-card">
          <div class="info-label">Payment Details</div>
          <div>Date: <strong>${formatDate(receipt.receipt_date)}</strong></div>
          <div>Method: <strong>${receipt.payment_method}</strong></div>
          ${receipt.payment_reference ? `<div>Ref: <strong>${receipt.payment_reference}</strong></div>` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:50%;">Item / Description</th>
            <th style="text-align:right;">Qty</th>
            <th style="text-align:right;">Unit Price</th>
            <th style="text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows || `<tr><td colspan="4" style="text-align:center;color:#4b5563;padding:16px;">Payment</td></tr>`}
        </tbody>
      </table>

      <div class="totals">
        <div class="totals-row"><span>Subtotal</span><span>${formatCurrency(receipt.subtotal || receipt.amount)}</span></div>
        ${receipt.discount > 0 ? `<div class="totals-row"><span>Discount</span><span>-${formatCurrency(receipt.discount)}</span></div>` : ''}
        <div class="totals-row grand"><span>TOTAL PAID</span><span>${formatCurrency(receipt.total || receipt.amount)}</span></div>
      </div>

      <div class="footer">
        <p style="font-weight:700;color:#000000;margin-bottom:4px;">Thank you for your business!</p>
        <p>Verified Payment Record · Generated via ROVA Financial Operating System</p>
        ${receipt.verification_code ? `<p style="font-size:9px;color:#6b7280;margin-top:4px;">Code: ${receipt.verification_code}</p>` : ''}
      </div>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=800,height=700');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.onload = () => {
    win.focus();
    win.print();
  };
}

/**
 * Generate mobile-friendly canvas receipt image data URL
 */
export async function generateReceiptImageDataUrl(
  receipt: Receipt,
  profile?: Profile | null,
  templateId: InvoiceTemplateId = 'classic-minimal'
): Promise<string> {
  const tpl = getInvoiceTemplate(templateId);
  const isBanner = tpl.headerStyle === 'banner';
  const canvas = document.createElement('canvas');
  canvas.width = 600;

  const items = receipt.items || [];
  const baseHeight = 450 + items.length * 36;
  canvas.height = baseHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const businessName = profile?.business_name || profile?.full_name || 'ROVA Business';

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header
  if (isBanner) {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, 94);
    grad.addColorStop(0, tpl.primaryDark);
    grad.addColorStop(1, tpl.primary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, 94);
  } else if (tpl.headerStyle === 'split-bar') {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    grad.addColorStop(0, tpl.primaryDark);
    grad.addColorStop(1, tpl.accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, 10);
    ctx.strokeStyle = '#d4d4d8';
    ctx.beginPath();
    ctx.moveTo(24, 94);
    ctx.lineTo(canvas.width - 24, 94);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, 6);
    ctx.strokeStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(24, 94);
    ctx.lineTo(canvas.width - 24, 94);
    ctx.stroke();
  }

  // Optional logo in header
  let nameStartX = 24;
  if (profile?.logo_url) {
    const logoImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = profile.logo_url!;
    });
    if (logoImg) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(24, 22, 48, 48, 8);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(26, 24, 44, 44, 6);
      ctx.clip();
      ctx.drawImage(logoImg, 26, 24, 44, 44);
      ctx.restore();
      nameStartX = 82;
    }
  }

  // Header text — User business name boldly at top
  ctx.fillStyle = isBanner ? tpl.headerText : '#000000';
  ctx.font = '900 22px sans-serif';
  ctx.fillText(businessName.toUpperCase().slice(0, 26), nameStartX, 44);

  ctx.font = 'bold 11px sans-serif';
  ctx.fillStyle = isBanner ? tpl.headerSubText : '#374151';
  ctx.fillText('OFFICIAL PAYMENT RECEIPT', nameStartX, 68);

  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = isBanner ? tpl.headerText : '#000000';
  ctx.textAlign = 'right';
  ctx.fillText(receipt.receipt_number, canvas.width - 24, 52);
  ctx.textAlign = 'left';

  // Customer Card Box (Crisp Black & White)
  ctx.fillStyle = '#fafafa';
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(24, 112, canvas.width - 48, 80, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4b5563';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('RECEIVED FROM', 40, 134);

  ctx.fillStyle = '#000000';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(receipt.customer_name, 40, 156);

  ctx.fillStyle = '#374151';
  ctx.font = '12px sans-serif';
  ctx.fillText(`Date: ${formatDate(receipt.receipt_date)} | Method: ${receipt.payment_method}`, 40, 176);

  // Items Table Header
  let y = 216;
  ctx.fillStyle = tpl.tableHeaderBg;
  ctx.fillRect(24, y, canvas.width - 48, 28);

  ctx.fillStyle = tpl.tableHeaderText;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('ITEM', 36, y + 18);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', 360, y + 18);
  ctx.fillText('PRICE', 460, y + 18);
  ctx.fillText('TOTAL', canvas.width - 36, y + 18);
  ctx.textAlign = 'left';

  // Items Rows (Crisp Black Text)
  y += 36;
  ctx.font = '13px sans-serif';
  items.forEach((item) => {
    ctx.fillStyle = '#000000';
    ctx.fillText(item.description.length > 28 ? item.description.substring(0, 25) + '...' : item.description, 36, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#111827';
    ctx.fillText(String(item.quantity), 360, y);
    ctx.fillText(formatCurrency(item.unit_price), 460, y);
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(formatCurrency(item.total), canvas.width - 36, y);
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(24, y + 10);
    ctx.lineTo(canvas.width - 24, y + 10);
    ctx.stroke();

    y += 34;
  });

  // Totals Section (Pure Black & White — no stray purple)
  y += 10;
  ctx.fillStyle = '#fafafa';
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 1;
  ctx.fillRect(24, y, canvas.width - 48, 70);
  ctx.strokeRect(24, y, canvas.width - 48, 70);

  ctx.fillStyle = '#374151';
  ctx.font = '12px sans-serif';
  ctx.fillText('Subtotal:', 300, y + 25);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#000000';
  ctx.fillText(formatCurrency(receipt.subtotal || receipt.amount), canvas.width - 40, y + 25);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#000000';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('TOTAL PAID:', 300, y + 54);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#000000';
  ctx.fillText(formatCurrency(receipt.total || receipt.amount), canvas.width - 40, y + 54);
  ctx.textAlign = 'left';

  // Footer
  y += 95;
  ctx.fillStyle = '#4b5563';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Thank you for your business!', canvas.width / 2, y);
  ctx.fillText('Generated by ROVA · www.rovabusiness.com', canvas.width / 2, y + 18);

  return canvas.toDataURL('image/png');
}
