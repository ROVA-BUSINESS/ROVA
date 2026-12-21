import {
  getBusinessInitials,
  getInvoiceTemplate,
  type InvoiceTemplateId,
} from './invoiceTemplates';

export interface PdfLineItem {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
}

export interface PdfInvoiceInput {
  invoice_number: string;
  businessName: string;
  businessLogoUrl?: string | null;
  templateId?: InvoiceTemplateId;
  client_name: string;
  client_email?: string | null;
  client_address?: string | null;
  issue_date: string;
  due_date: string;
  status: string;
  subtotal: number;
  discount_rate?: number;
  discount_amount?: number;
  tax_rate?: number;
  tax_amount?: number;
  total: number;
  amount_paid?: number;
  notes?: string | null;
  payment_link_url?: string | null;
  bankName?: string | null;
  accountName?: string | null;
  accountNumber?: string | null;
  items?: PdfLineItem[];
}

export interface PdfReceiptInput {
  receipt_number: string;
  businessName: string;
  businessLogoUrl?: string | null;
  templateId?: InvoiceTemplateId;
  businessPhone?: string | null;
  businessAddress?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  receipt_date: string;
  payment_method: string;
  payment_reference?: string | null;
  status: string;
  description?: string | null;
  subtotal?: number;
  tax_amount?: number;
  total: number;
  amount?: number;
  items?: PdfLineItem[];
}

const FONT_STACK = '"Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function fmtNaira(n: number): string {
  const num = Number(n) || 0;
  return `₦${num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDateLabel(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: 'numeric' });
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function buildPdfFromJpeg(jpegBytes: Uint8Array, widthPx: number, heightPx: number): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let offset = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  offsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = offset;
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets[3] = offset;
  pushStr(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n'
  );

  offsets[4] = offset;
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  const contentStream = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q\n';
  offsets[5] = offset;
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefOffset = offset;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

async function canvasToPdfFile(canvas: HTMLCanvasElement, filename: string): Promise<File> {
  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page image'))),
      'image/jpeg',
      0.92
    );
  });
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBytes = buildPdfFromJpeg(jpegBytes, canvas.width, canvas.height);
  const pdfCopy = new Uint8Array(pdfBytes.length);
  pdfCopy.set(pdfBytes);
  return new File([pdfCopy], filename, { type: 'application/pdf' });
}

async function loadImageSafe(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function generateInvoicePdfFile(inv: PdfInvoiceInput): Promise<File> {
  const tpl = getInvoiceTemplate(inv.templateId);
  const W = 1240;
  const H = 1754;
  const M = 84;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // White A4 background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const bizName = (inv.businessName || 'Business Name').trim();
  const logoImg = await loadImageSafe(inv.businessLogoUrl);
  const isBanner = tpl.headerStyle === 'banner';

  let y = 0;

  if (isBanner) {
    // Full-width gradient banner header
    const grad = ctx.createLinearGradient(0, 0, W, 224);
    grad.addColorStop(0, tpl.primaryDark);
    grad.addColorStop(1, tpl.primary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 224);

    // Subtle accent bottom edge
    ctx.fillStyle = tpl.accent;
    ctx.fillRect(0, 220, W, 6);
  } else if (tpl.headerStyle === 'split-bar') {
    // Bold colored top bar
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, tpl.primaryDark);
    grad.addColorStop(1, tpl.accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 18);
  } else {
    // Classic crisp top bar
    ctx.fillStyle = tpl.primaryDark;
    ctx.fillRect(0, 0, W, 12);
  }

  // Logo (or crisp monogram fallback) + Business Name (Top Left)
  const logoSize = 82;
  const logoY = isBanner ? 62 : 52;
  let textStartX = M + logoSize + 22;

  if (logoImg) {
    drawRoundedRect(
      ctx,
      M,
      logoY,
      logoSize,
      logoSize,
      14,
      '#ffffff',
      isBanner ? 'rgba(255,255,255,0.4)' : tpl.softBorder
    );
    ctx.save();
    ctx.beginPath();
    ctx.roundRect?.(M + 4, logoY + 4, logoSize - 8, logoSize - 8, 10);
    if (!ctx.roundRect) ctx.rect(M + 4, logoY + 4, logoSize - 8, logoSize - 8);
    ctx.clip();
    ctx.drawImage(logoImg, M + 4, logoY + 4, logoSize - 8, logoSize - 8);
    ctx.restore();
  } else {
    drawRoundedRect(
      ctx,
      M,
      logoY,
      logoSize,
      logoSize,
      14,
      isBanner ? 'rgba(255,255,255,0.18)' : tpl.softBg,
      isBanner ? 'rgba(255,255,255,0.45)' : tpl.softBorder
    );
    ctx.fillStyle = isBanner ? '#ffffff' : tpl.primary;
    ctx.font = `900 30px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText(getBusinessInitials(bizName), M + logoSize / 2, logoY + 52);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = tpl.headerText;
  ctx.font = `900 36px ${FONT_STACK}`;
  const bizLines = wrapLines(ctx, bizName.toUpperCase(), 520);
  y = isBanner ? 96 : 88;
  for (const line of bizLines.slice(0, 2)) {
    ctx.fillText(line, textStartX, y);
    y += 42;
  }
  ctx.fillStyle = tpl.headerSubText;
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('OFFICIAL INVOICE', textStartX, y + 4);

  // Invoice Meta (Top Right)
  ctx.textAlign = 'right';
  ctx.fillStyle = tpl.headerSubText;
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('INVOICE', W - M, isBanner ? 78 : 74);
  ctx.fillStyle = tpl.headerText;
  ctx.font = `800 34px ${FONT_STACK}`;
  ctx.fillText(inv.invoice_number, W - M, isBanner ? 120 : 116);

  const statusText = (inv.status || 'unpaid').replace('_', ' ').toUpperCase();
  ctx.font = `700 14px ${FONT_STACK}`;
  const badgeW = Math.max(112, ctx.measureText(statusText).width + 34);
  const badgeY = isBanner ? 138 : 134;
  drawRoundedRect(ctx, W - M - badgeW, badgeY, badgeW, 34, 17, tpl.badgeBg, tpl.badgeBorder);
  ctx.fillStyle = tpl.badgeText;
  ctx.textAlign = 'center';
  ctx.fillText(statusText, W - M - badgeW / 2, badgeY + 22);
  ctx.textAlign = 'left';

  // Divider (for non-banner templates)
  if (isBanner) {
    y = 250;
  } else {
    y = Math.max(y + 42, 198);
    ctx.strokeStyle = tpl.softBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, y);
    ctx.lineTo(W - M, y);
    ctx.stroke();
    y += 18;
  }

  // Parties & Dates
  y += 28;
  ctx.fillStyle = tpl.primary;
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.fillText('BILL TO', M, y);
  ctx.fillText('ISSUE DATE', 680, y);
  ctx.fillText('DUE DATE', 920, y);

  ctx.fillStyle = '#111827';
  ctx.font = `800 24px ${FONT_STACK}`;
  ctx.fillText(inv.client_name || 'Customer', M, y + 36);
  ctx.font = `600 19px ${FONT_STACK}`;
  ctx.fillText(fmtDateLabel(inv.issue_date), 680, y + 34);
  ctx.fillText(fmtDateLabel(inv.due_date), 920, y + 34);

  let clientInfoY = y + 66;
  ctx.fillStyle = '#4b5563';
  ctx.font = `400 17px ${FONT_STACK}`;
  if (inv.client_email) {
    ctx.fillText(inv.client_email, M, clientInfoY);
    clientInfoY += 26;
  }
  if (inv.client_address) {
    for (const addrLine of wrapLines(ctx, inv.client_address, 540).slice(0, 2)) {
      ctx.fillText(addrLine, M, clientInfoY);
      clientInfoY += 26;
    }
  }

  // Table Header
  y = Math.max(clientInfoY + 26, y + 112);
  drawRoundedRect(ctx, M, y, W - M * 2, 50, 8, tpl.tableHeaderBg, tpl.softBorder);
  ctx.fillStyle = tpl.tableHeaderText;
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('DESCRIPTION', M + 18, y + 31);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', 760, y + 31);
  ctx.fillText('UNIT PRICE', 940, y + 31);
  ctx.fillText('AMOUNT', W - M - 18, y + 31);
  ctx.textAlign = 'left';

  y += 70;
  const lineItems = (inv.items && inv.items.length > 0)
    ? inv.items
    : [{ description: `Invoice ${inv.invoice_number}`, quantity: 1, unit_price: inv.total, amount: inv.total }];

  const maxRows = 12;
  const visibleItems = lineItems.slice(0, maxRows);
  for (let idx = 0; idx < visibleItems.length; idx++) {
    const item = visibleItems[idx];
    if (idx % 2 === 1 && tpl.headerStyle !== 'minimal') {
      ctx.fillStyle = tpl.softBg;
      ctx.fillRect(M, y - 30, W - M * 2, 50);
    }

    ctx.fillStyle = '#111827';
    ctx.font = `600 18px ${FONT_STACK}`;
    const desc = wrapLines(ctx, item.description || 'Item', 540)[0] || 'Item';
    ctx.fillText(desc, M + 18, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#374151';
    ctx.font = `500 18px ${FONT_STACK}`;
    ctx.fillText(String(item.quantity), 760, y);
    ctx.fillText(fmtNaira(item.unit_price), 940, y);
    ctx.fillStyle = '#111827';
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillText(fmtNaira(item.amount), W - M - 18, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, y + 20);
    ctx.lineTo(W - M, y + 20);
    ctx.stroke();
    y += 52;
  }

  if (lineItems.length > maxRows) {
    ctx.fillStyle = '#4b5563';
    ctx.font = `italic 16px ${FONT_STACK}`;
    ctx.fillText(`+ ${lineItems.length - maxRows} more line item(s)`, M + 18, y);
    y += 38;
  }

  // Totals Block (Right Aligned)
  y = Math.max(y + 24, 920);
  const totX = 680;
  const totW = W - M - totX;

  const drawTotalRow = (label: string, value: string, bold = false, color = '#111827') => {
    ctx.fillStyle = bold ? color : '#4b5563';
    ctx.font = `${bold ? '800' : '500'} 19px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, totX + 12, y);
    ctx.fillStyle = color;
    ctx.font = `${bold ? '800' : '600'} 19px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.fillText(value, W - M - 12, y);
    ctx.textAlign = 'left';
    y += 36;
  };

  const subtotalVal = Number(inv.subtotal ?? inv.total) || 0;
  const discountVal = Number(inv.discount_amount) || 0;
  const vatVal = Number(inv.tax_amount) || 0;
  const totalVal = Number(inv.total) || 0;
  const paidVal = Number(inv.amount_paid) || 0;
  const balanceVal = Math.max(0, totalVal - paidVal);

  drawTotalRow('Subtotal', fmtNaira(subtotalVal));
  drawTotalRow('Discount', discountVal > 0 ? `-${fmtNaira(discountVal)}` : fmtNaira(0));
  drawTotalRow('VAT', fmtNaira(vatVal));

  // Highlighted Grand Total Pill
  drawRoundedRect(ctx, totX, y - 24, totW, 52, 10, tpl.softBg, tpl.softBorder);
  ctx.fillStyle = tpl.primaryDark;
  ctx.font = `900 22px ${FONT_STACK}`;
  ctx.fillText('TOTAL', totX + 16, y + 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = tpl.primary;
  ctx.font = `900 24px ${FONT_STACK}`;
  ctx.fillText(fmtNaira(totalVal), W - M - 16, y + 10);
  ctx.textAlign = 'left';
  y += 58;

  drawTotalRow('Amount paid', fmtNaira(paidVal), false, '#047857');
  drawTotalRow('Balance due', fmtNaira(balanceVal), true, balanceVal > 0 ? tpl.primaryDark : '#047857');

  // Payment Details Block
  y = Math.max(y + 24, 1280);
  drawRoundedRect(ctx, M, y, W - M * 2, 148, 10, tpl.softBg, tpl.softBorder);
  ctx.fillStyle = tpl.primaryDark;
  ctx.font = `800 18px ${FONT_STACK}`;
  ctx.fillText('Payment Details', M + 24, y + 36);
  ctx.fillStyle = '#1f2937';
  ctx.font = `500 17px ${FONT_STACK}`;
  ctx.fillText(`Bank: ${inv.bankName || 'Example Bank'}`, M + 24, y + 70);
  ctx.fillText(`Account Name: ${inv.accountName || bizName}`, M + 24, y + 100);
  ctx.fillText(`Account Number: ${inv.accountNumber || '0000000000'}`, M + 24, y + 130);
  y += 168;

  if (inv.notes) {
    drawRoundedRect(ctx, M, y, W - M * 2, 92, 10, '#fafafa', '#e5e7eb');
    ctx.fillStyle = tpl.primaryDark;
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillText('NOTES', M + 20, y + 28);
    ctx.fillStyle = '#374151';
    ctx.font = `400 16px ${FONT_STACK}`;
    let ny = y + 54;
    for (const nl of wrapLines(ctx, inv.notes, W - M * 2 - 40).slice(0, 2)) {
      ctx.fillText(nl, M + 20, ny);
      ny += 22;
    }
  }

  // Footer
  ctx.strokeStyle = tpl.softBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(M, H - 96);
  ctx.lineTo(W - M, H - 96);
  ctx.stroke();
  ctx.fillStyle = '#000000';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('Thank you for your business!', W / 2, H - 54);
  ctx.textAlign = 'left';

  return canvasToPdfFile(canvas, `invoice-${inv.invoice_number}.pdf`);
}

export async function generateReceiptPdfFile(receipt: PdfReceiptInput): Promise<File> {
  const tpl = getInvoiceTemplate(receipt.templateId || 'classic-minimal');
  const isBanner = tpl.headerStyle === 'banner';
  const W = 1240;
  const H = 1754;
  const M = 84;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const bizName = (receipt.businessName || 'ROVA Business').trim();
  const logoImg = await loadImageSafe(receipt.businessLogoUrl);

  if (isBanner) {
    const grad = ctx.createLinearGradient(0, 0, W, 224);
    grad.addColorStop(0, tpl.primaryDark);
    grad.addColorStop(1, tpl.primary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 224);
    ctx.fillStyle = tpl.accent;
    ctx.fillRect(0, 220, W, 6);
  } else if (tpl.headerStyle === 'split-bar') {
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, tpl.primaryDark);
    grad.addColorStop(1, tpl.accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 16);
  } else {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, 10);
  }

  // Optional Business Logo + Bold Business Name (Top Left)
  const logoSize = 78;
  const logoY = isBanner ? 62 : 48;
  let textStartX = M + logoSize + 20;
  if (logoImg) {
    drawRoundedRect(ctx, M, logoY, logoSize, logoSize, 12, '#ffffff', isBanner ? 'rgba(255,255,255,0.4)' : '#d4d4d8');
    ctx.save();
    ctx.beginPath();
    ctx.roundRect?.(M + 4, logoY + 4, logoSize - 8, logoSize - 8, 9);
    if (!ctx.roundRect) ctx.rect(M + 4, logoY + 4, logoSize - 8, logoSize - 8);
    ctx.clip();
    ctx.drawImage(logoImg, M + 4, logoY + 4, logoSize - 8, logoSize - 8);
    ctx.restore();
  } else {
    drawRoundedRect(
      ctx,
      M,
      logoY,
      logoSize,
      logoSize,
      12,
      isBanner ? 'rgba(255,255,255,0.18)' : '#f4f4f5',
      isBanner ? 'rgba(255,255,255,0.45)' : '#d4d4d8'
    );
    ctx.fillStyle = isBanner ? '#ffffff' : '#111827';
    ctx.font = `900 28px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText(getBusinessInitials(bizName), M + logoSize / 2, logoY + 49);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = isBanner ? tpl.headerText : '#000000';
  ctx.font = `900 36px ${FONT_STACK}`;
  const bizLines = wrapLines(ctx, bizName.toUpperCase(), 520);
  let y = isBanner ? 94 : 84;
  for (const line of bizLines.slice(0, 2)) {
    ctx.fillText(line, textStartX, y);
    y += 42;
  }

  ctx.fillStyle = isBanner ? tpl.headerSubText : '#374151';
  ctx.font = `500 16px ${FONT_STACK}`;
  if (receipt.businessPhone) {
    ctx.fillText(`Tel: ${receipt.businessPhone}`, textStartX, y + 4);
    y += 24;
  }
  if (receipt.businessAddress) {
    ctx.fillText(receipt.businessAddress, textStartX, y + 4);
    y += 24;
  }

  // Receipt Meta (Top Right)
  ctx.textAlign = 'right';
  ctx.fillStyle = isBanner ? tpl.headerSubText : '#111827';
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('OFFICIAL PAYMENT RECEIPT', W - M, isBanner ? 78 : 74);
  ctx.fillStyle = isBanner ? tpl.headerText : '#000000';
  ctx.font = `800 34px ${FONT_STACK}`;
  ctx.fillText(receipt.receipt_number, W - M, isBanner ? 120 : 116);

  const badgeText = receipt.status === 'voided' || receipt.status === 'cancelled' ? 'CANCELLED' : 'PAID IN FULL';
  const badgeBg = isBanner ? tpl.badgeBg : '#f4f4f5';
  const badgeFg = isBanner ? tpl.badgeText : '#111827';
  const badgeBorder = isBanner ? tpl.badgeBorder : '#111827';
  ctx.font = `700 14px ${FONT_STACK}`;
  const badgeW = 148;
  const badgeY = isBanner ? 138 : 134;
  drawRoundedRect(ctx, W - M - badgeW, badgeY, badgeW, 34, 17, badgeBg, badgeBorder);
  ctx.fillStyle = badgeFg;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, W - M - badgeW / 2, badgeY + 22);
  ctx.textAlign = 'left';

  // Divider
  if (isBanner) {
    y = 248;
  } else {
    y = Math.max(y + 34, 206);
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, y);
    ctx.lineTo(W - M, y);
    ctx.stroke();
  }

  // Amount Highlight Card (Crisp Black Text on White/Neutral Card)
  y += 38;
  const amt = receipt.total || receipt.amount || 0;
  drawRoundedRect(ctx, M, y, W - M * 2, 132, 12, '#fafafa', '#d4d4d8');
  ctx.fillStyle = '#374151';
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('AMOUNT RECEIVED', M + 28, y + 44);
  ctx.fillStyle = '#000000';
  ctx.font = `900 44px ${FONT_STACK}`;
  ctx.fillText(fmtNaira(amt), M + 28, y + 100);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#374151';
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('DATE & METHOD', W - M - 28, y + 44);
  ctx.fillStyle = '#000000';
  ctx.font = `700 20px ${FONT_STACK}`;
  ctx.fillText(fmtDateLabel(receipt.receipt_date), W - M - 28, y + 78);
  ctx.fillStyle = '#374151';
  ctx.font = `600 17px ${FONT_STACK}`;
  ctx.fillText(receipt.payment_method || 'Cash / Transfer', W - M - 28, y + 108);
  ctx.textAlign = 'left';

  // Received From
  y += 176;
  ctx.fillStyle = '#374151';
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('RECEIVED FROM', M, y);
  ctx.fillStyle = '#000000';
  ctx.font = `800 24px ${FONT_STACK}`;
  ctx.fillText(receipt.customer_name || 'Customer', M, y + 36);

  let infoY = y + 66;
  ctx.fillStyle = '#374151';
  ctx.font = `400 17px ${FONT_STACK}`;
  if (receipt.customer_phone) {
    ctx.fillText(`Phone: ${receipt.customer_phone}`, M, infoY);
    infoY += 26;
  }
  if (receipt.customer_email) {
    ctx.fillText(`Email: ${receipt.customer_email}`, M, infoY);
    infoY += 26;
  }
  if (receipt.payment_reference) {
    ctx.fillText(`Ref: ${receipt.payment_reference}`, M, infoY);
    infoY += 26;
  }

  // Line items or Description
  y = Math.max(infoY + 28, y + 114);
  drawRoundedRect(ctx, M, y, W - M * 2, 48, 8, tpl.tableHeaderBg, '#d4d4d8');
  ctx.fillStyle = tpl.tableHeaderText;
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('ITEM / PAYMENT DETAILS', M + 18, y + 30);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', 760, y + 30);
  ctx.fillText('UNIT PRICE', 940, y + 30);
  ctx.fillText('TOTAL', W - M - 18, y + 30);
  ctx.textAlign = 'left';

  y += 68;
  const rows: PdfLineItem[] =
    receipt.items && receipt.items.length > 0
      ? receipt.items
      : [{ description: receipt.description || 'Payment received', quantity: 1, unit_price: amt, amount: amt }];

  for (const item of rows.slice(0, 12)) {
    ctx.fillStyle = '#111827';
    ctx.font = `600 18px ${FONT_STACK}`;
    const desc = wrapLines(ctx, item.description || 'Payment', 540)[0] || 'Payment';
    ctx.fillText(desc, M + 18, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#374151';
    ctx.font = `500 18px ${FONT_STACK}`;
    ctx.fillText(String(item.quantity), 760, y);
    ctx.fillText(fmtNaira(item.unit_price), 940, y);
    ctx.fillStyle = '#111827';
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillText(fmtNaira(item.amount), W - M - 18, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#f3f4f6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, y + 20);
    ctx.lineTo(W - M, y + 20);
    ctx.stroke();
    y += 54;
  }

  // Total Paid Summary
  y += 30;
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(690, y);
  ctx.lineTo(W - M, y);
  ctx.stroke();
  y += 36;
  ctx.fillStyle = '#111827';
  ctx.font = `800 22px ${FONT_STACK}`;
  ctx.fillText('TOTAL PAID', 690, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#15803d';
  ctx.font = `900 28px ${FONT_STACK}`;
  ctx.fillText(fmtNaira(amt), W - M, y);
  ctx.textAlign = 'left';

  // Footer
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(M, H - 96);
  ctx.lineTo(W - M, H - 96);
  ctx.stroke();
  ctx.fillStyle = '#6b7280';
  ctx.font = `500 15px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${bizName} · Thank you for your business! · Generated via ROVA`, W / 2, H - 56);
  ctx.textAlign = 'left';

  return canvasToPdfFile(canvas, `receipt-${receipt.receipt_number}.pdf`);
}

