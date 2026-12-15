export type SelarPaymentStatus =
  | 'successful'
  | 'pending'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'reversed';

export interface ParsedSelarEmail {
  orderRef: string;
  buyerEmail: string;
  buyerName: string | null;
  productName: string;
  productId: string | null;
  amountNaira: number;
  currency: string;
  paymentStatus: SelarPaymentStatus;
  plan: 'basic_monthly' | 'business_monthly' | null;
  isRenewal: boolean;
  transactionTimestamp: string;
  validationError: string | null;
}

const MERCHANT_EXCLUDED_EMAIL_DOMAINS = ['@selar.co', '@selar.com'];

/**
 * Parses a Selar merchant notification email into a structured, validated payment record.
 * Returns null if the email is not a Selar order/payment notification.
 */
export function parseSelarEmail(
  rawText: string,
  subject: string,
  msgId: string,
  internalDate?: string
): ParsedSelarEmail | null {
  const combined = `Subject: ${subject}\n${rawText}`.replace(/[ \t]+/g, ' ').trim();
  const lower = combined.toLowerCase();

  // Must look like a Selar order/sale/subscription/refund email
  const isSelarNotification =
    lower.includes('selar') ||
    /you(?:'ve|\s+have)?\s+made\s+a\s+sale/i.test(combined) ||
    /new\s+sale/i.test(combined) ||
    /subscription\s+renew/i.test(combined) ||
    /order\s*(?:id|#|number|ref)/i.test(combined);

  if (!isSelarNotification) return null;

  // Determine payment status
  let paymentStatus: SelarPaymentStatus = 'successful';
  if (/\b(refund|refunded)\b/i.test(combined)) {
    paymentStatus = 'refunded';
  } else if (/\b(reversed|reversal|chargeback|dispute)\b/i.test(combined)) {
    paymentStatus = 'reversed';
  } else if (/\b(failed|declined|unsuccessful)\b/i.test(combined)) {
    paymentStatus = 'failed';
  } else if (/\b(cancelled|canceled)\b/i.test(combined)) {
    paymentStatus = 'cancelled';
  } else if (/\b(pending|awaiting payment|processing)\b/i.test(combined) && !/\b(paid|successful|completed|confirmed|made a sale)\b/i.test(combined)) {
    paymentStatus = 'pending';
  }

  // Extract amount & currency
  let currency = 'NGN';
  let amountNaira = 0;

  const amountMatch =
    combined.match(/(?:amount\s*paid|total\s*paid|amount|total|price|revenue)[:\s\r\n]*(NGN|₦|USD|\$|GBP|£|EUR|€|GHS|KES)?\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    combined.match(/(NGN|₦|USD|\$|GBP|£|EUR|€|GHS|KES)\s*([\d,]+(?:\.\d{1,2})?)/i);

  if (amountMatch) {
    const rawCurr = (amountMatch[1] || 'NGN').toUpperCase();
    if (rawCurr === '₦' || rawCurr === 'NGN') currency = 'NGN';
    else if (rawCurr === '$' || rawCurr === 'USD') currency = 'USD';
    else if (rawCurr === '£' || rawCurr === 'GBP') currency = 'GBP';
    else if (rawCurr === '€' || rawCurr === 'EUR') currency = 'EUR';
    else currency = rawCurr;

    const parsedAmt = parseFloat(amountMatch[2].replace(/,/g, ''));
    if (!isNaN(parsedAmt)) amountNaira = parsedAmt;
  }

  const receiptUrlMatch = combined.match(/selar\.com\/receipt\/([A-Z0-9_\-]{5,40})/i);

  // Require either a parsed amount (>0 or explicit receipt URL) or an explicit non-successful status
  if (!receiptUrlMatch && amountNaira <= 0 && paymentStatus === 'successful') {
    return null;
  }

  // Extract Order Reference — prefer exact Receipt URL (/receipt/<REF>), then explicit labels
  const refMatch =
    receiptUrlMatch ||
    combined.match(/(?:order\s*(?:id|no|number|ref|reference)|transaction\s*(?:id|ref|reference)|receipt\s*(?:no|id))[:\s#\r\n]*([A-Z0-9][A-Z0-9_\-]{3,40})/i) ||
    combined.match(/\breference\b[:\s#\r\n]+(?!receipt\b)([A-Z0-9][A-Z0-9_\-]{3,40})/i) ||
    combined.match(/order\s*#\s*([A-Z0-9_\-]{4,40})/i);
  const orderRef = refMatch ? refMatch[1].trim() : `SELAR-GMAIL-${msgId}`;

  // Extract Customer / Buyer Email — prefer Customer Information / Billable block, then explicit labels, then fallback
  let buyerEmail = '';
  const customerBlockMatch = combined.match(
    /(?:customer\s*information|billable)[\s\S]{0,160}?([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/i
  );
  const labeledEmailMatch = combined.match(
    /(?:customer\s*email|buyer\s*email|subscriber\s*email|client\s*email|email(?:\s*address)?)[:\s\r\n]*([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/i
  );
  if (customerBlockMatch) {
    buyerEmail = customerBlockMatch[1].trim().toLowerCase();
  } else if (labeledEmailMatch) {
    buyerEmail = labeledEmailMatch[1].trim().toLowerCase();
  } else {
    const allEmails = combined.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g) || [];
    const candidate = allEmails.find(
      (em) => !MERCHANT_EXCLUDED_EMAIL_DOMAINS.some((dom) => em.toLowerCase().endsWith(dom))
    );
    if (candidate) buyerEmail = candidate.toLowerCase();
  }

  // Extract Buyer Name (handles "Billable\n<Name>" and "Customer Name: <Name>")
  const billableNameMatch = combined.match(
    /billable[\r\n]+[ \t]*([A-Za-z][A-Za-z0-9 .'\-]{1,60})/i
  );
  const nameMatch =
    billableNameMatch ||
    combined.match(
      /(?:customer\s*name|buyer\s*name|subscriber\s*name|buyer):[ \t]*([A-Za-z][A-Za-z .'\-]{1,60})/i
    );
  const buyerName = nameMatch ? nameMatch[1].trim() : null;

  // Extract Product Name (handles "1x ROVA Basic Monthly" in Purchase Summary and "Product: ...") & Optional Product ID
  const qtyProdMatch = combined.match(/\b\d+x\s+([^\n\r₦]{2,100}?)(?=\s*(?:₦|NGN|\n|\r|$))/i);
  const prodMatch =
    qtyProdMatch ||
    combined.match(/(?:product(?:\s*name)?|item|plan|subscription)[:\s\r\n]+([^\n\r]{2,100})/i);
  const productName = prodMatch ? prodMatch[1].trim() : subject || 'Selar Subscription';

  const prodIdMatch = combined.match(/product\s*id[:\s#\r\n]*([A-Za-z0-9_\-]{3,40})/i);
  const productId = prodIdMatch ? prodIdMatch[1].trim() : null;

  const isRenewal = /\b(renew|renewal|renewed|recurring)\b/i.test(combined);

  // Strict plan + price + currency verification
  let plan: 'basic_monthly' | 'business_monthly' | null = null;
  let validationError: string | null = null;

  if (currency !== 'NGN') {
    validationError = `Invalid currency: ${currency} (expected NGN)`;
  } else if (amountNaira === 3000) {
    plan = 'basic_monthly';
  } else if (amountNaira === 15000) {
    plan = 'business_monthly';
  } else if (paymentStatus === 'successful') {
    validationError = `Amount ₦${amountNaira} does not match Basic (₦3,000) or Business (₦15,000)`;
  }

  if (!buyerEmail && !validationError) {
    validationError = 'Customer email not found in Selar notification';
  }

  const transactionTimestamp = internalDate
    ? new Date(parseInt(internalDate, 10)).toISOString()
    : new Date().toISOString();

  return {
    orderRef,
    buyerEmail,
    buyerName,
    productName,
    productId,
    amountNaira,
    currency,
    paymentStatus,
    plan,
    isRenewal,
    transactionTimestamp,
    validationError,
  };
}

