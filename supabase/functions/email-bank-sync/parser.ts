export interface ParsedBankEmail {
  amount: number;
  balanceAfter: number | null;
  type: 'income' | 'expense';
  reference: string;
  description: string;
  date: string;
}

const AVAILABLE_BALANCE_PATTERNS = [
  /(?:available balance|available bal)(?:\s+is(?:\s+now)?)?[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*\(NGN\)|\s*NGN|\s*CR|\s*DR)?/i,
];

const OTHER_BALANCE_PATTERNS = [
  // First Bank: "Cleared Balance  NGN57,744.27 CR"
  /(?:cleared balance|ledger balance)(?:\s+is(?:\s+now)?)?[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*CR|\s*DR)?/i,
  /(?:new balance|current balance|account balance|palmpay balance|wallet balance|balance after|bal)(?:\s+is(?:\s+now)?)?[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*\(NGN\)|\s*NGN)?/i,
  /(?:NGN|₦)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:available|balance)/i,
];

export function extractBalanceFromEmail(body: string): number | null {
  const text = body.replace(/[ \t]+/g, ' ').trim();
  for (const p of AVAILABLE_BALANCE_PATTERNS) {
    const m = text.match(p);
    if (m) {
      const parsed = parseFloat(m[1].replace(/,/g, ''));
      if (!isNaN(parsed)) return parsed;
    }
  }
  for (const p of OTHER_BALANCE_PATTERNS) {
    const m = text.match(p);
    if (m) {
      const parsed = parseFloat(m[1].replace(/,/g, ''));
      if (!isNaN(parsed)) return parsed;
    }
  }
  return null;
}

// ------------------------------------------------------------------
// Parse email text for Nigerian bank transaction data
// ------------------------------------------------------------------
export function parseEmailBody(
  body: string,
  bank: string,
  msgId: string,
  internalDate?: string
): ParsedBankEmail | null {
  // Normalize: remove excess whitespace but keep newlines
  const text = body.replace(/[ \t]+/g, ' ').trim();

  // ---- AMOUNT ----
  // First Bank format: "Amount  30,000.00 CR" (CR = credit, DR = debit as suffix)
  // FCMB format:       "Amount: 1,000.00 (NGN)"
  // GTBank/Zenith:     "NGN 5,000.00"
  const amountPatterns = [
    // First Bank: "Amount  30,000.00 CR" or "Amount 30,000.00 DR"
    /(?:amount|transaction amount|transfer amount|received amount|credited amount|txn amount)[:\s\r\n]*([,\d]+(?:\.\d{1,2})?)\s*(CR|DR)\b/i,
    // Standard & PalmPay: "Transfer Amount:\n NGN 20.00" or "Amount: NGN 1,000.00"
    /(?:amount|transaction amount|transfer amount|received amount|credited amount|txn amount)[:\s\r\n]*(?:NGN|₦|ngn)?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*\(NGN\)|\s*NGN)?/i,
    // Prefix NGN/₦ e.g. "₦5,000.00" or "NGN 20.00"
    /(?:NGN|₦)\s*([\d,]+(?:\.\d{1,2})?)/i,
    // Suffix NGN/₦ e.g. "5,000.00 NGN"
    /([\d,]+(?:\.\d{2}))\s*(?:NGN|₦|\(NGN\))/i,
  ];

  // ---- BALANCE ----
  const availableBalancePatterns = AVAILABLE_BALANCE_PATTERNS;
  const otherBalancePatterns = OTHER_BALANCE_PATTERNS;

  // ---- TYPE ----
  // Check explicit credit/debit indicators first, AND prioritize PalmPay/fintech
  // outgoing ("Your transfer... sent", "Recipient Name:") and incoming ("You have successfully received", "Sender:") before generic fallbacks.
  const typePatterns = [
    // 1. Explicit PalmPay / fintech outgoing transfer -> Debit (expense)
    /your transfer of\s+(?:NGN|₦)?[\d,.]+\s+has been (?:successfully\s+)?(sent)/i,
    /\byou(?:'ve|\s+have|\s+just)?(?:\s+successfully)?\s+(sent|transferred)\b/i,
    /recipient\s*(?:name|account|bank)\s*:/i,
    // 2. Explicit PalmPay / fintech incoming transfer -> Credit (income)
    /\byou(?:'ve|\s+have|\s+just)?(?:\s+successfully)?\s+(received)\b/i,
    /\b(transfer received|receive transfer|money received|incoming transfer|deposit successful|payment received|inward transfer)\b/i,
    /(?:sender|payer)(?:\s*(?:name|account|bank))?\s*:/i,
    // 3. First Bank CR/DR suffix on the amount line
    /(?:amount|transaction amount|transfer amount|txn amount)[:\s\r\n]*[\d,]+(?:\.\d{1,2})?\s*(CR|DR)\b/i,
    // 4. Labeled credit/debit field
    /(?:transaction type|txn type|credit\/debit)[: \t]*(credit|debit)\b/i,
    /\b(credited|debited)\b/i,
    /\b(credit|debit)\s+(?:alert|notification|transaction)\b/i,
    /your\s+(?:[a-z]+\s+)?account\s+(?:has been\s+)?(credited|debited)\b/i,
    // 5. Standalone CR/DR near balance line (fallback)
    /\bNGN[\d,]+(?:\.\d{1,2})?\s*(CR|DR)\b/i,
  ];

  // ---- REFERENCE ----
  // First Bank narration: "CPWInward: 100004260517135717160126116469 /MAYOKUN V"
  // PalmPay: "Transaction ID:\n 033f06pg1300" / "Session ID: 100033..."
  const refPatterns = [
    /(?:tran id|transaction id|trans id)[:\s\r\n]*([A-Z0-9\/\-]{5,36})/i,
    /(?:reference|ref no|ref|receipt no|trace id|session id)[:\s#\r\n]*([A-Z0-9\/\-]{5,36})/i,
    // First Bank / inward transfer narration: long digit string
    /(?:CPWInward|NIPInward|NIPOutward|Transfer)[:\s]*(\d{10,30})/i,
  ];

  // ---- DESCRIPTION / NARRATION ----
  // Use [ \t]* on same-line labels so "Transaction Details:\nTransfer Amount:" does NOT swallow "Transfer Amount:"!
  const descPatterns = [
    // Same-line: "Narration: ..." or "Description: ..."
    /(?:narration|description)[ \t]*:?[ \t]*([\w][^\n\r]{3,120})/i,
    // Next-line: label on one line, value on the next
    /(?:narration|description)[ \t]*:?[ \t]*\r?\n[ \t]*([^\n\r]{3,120})/i,
    // Wider fallback: remark / remarks / info (same-line only)
    /(?:remarks?|info)[ \t]*:?[ \t]*([\w][^\n\r]{3,120})/i,
    // Generic transfer fallback
    /(?:payment for|transfer to|transfer from)[ \t]*:?[ \t]*([^\n\r]{3,60})/i,
  ];

  // Find first match across multiple patterns
  function findMatch(patterns: RegExp[]): RegExpMatchArray | null {
    for (const p of patterns) {
      const m = text.match(p);
      if (m) return m;
    }
    return null;
  }

  const amountMatch = findMatch(amountPatterns);
  let balanceMatch = findMatch(availableBalancePatterns);
  if (!balanceMatch) {
    balanceMatch = findMatch(otherBalancePatterns);
  }
  const typeMatch = findMatch(typePatterns);
  const refMatch = findMatch(refPatterns);
  const descMatch = findMatch(descPatterns);

  // Amount is required; type is required
  if (!amountMatch) {
    return null;
  }
  if (!typeMatch) {
    return null;
  }

  // Parse amount — group 1 is always the numeric string
  const amountStr = amountMatch[1].replace(/,/g, '');
  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) return null;

  // Parse balance
  let balanceAfter: number | null = null;
  if (balanceMatch) {
    const parsedBal = parseFloat(balanceMatch[1].replace(/,/g, ''));
    if (!isNaN(parsedBal)) balanceAfter = parsedBal;
  }

  // Parse transaction type
  // Matched pattern may capture credit/cr vs debit/dr/sent/transferred/recipient vs received/incoming/sender
  const matchedFull = (typeMatch[0] || '').toLowerCase();
  const typeRaw = (typeMatch[1] || matchedFull).toLowerCase();
  const isCredit =
    typeRaw === 'cr' ||
    typeRaw.includes('credit') ||
    typeRaw.includes('receive') ||
    typeRaw.includes('incoming') ||
    typeRaw.includes('deposit') ||
    typeRaw.includes('inward') ||
    matchedFull.startsWith('sender') ||
    matchedFull.startsWith('payer');
  const txType = isCredit ? 'income' : 'expense';

  // Parse date using the exact time Gmail received the email (most reliable)
  const txDate = internalDate ? new Date(parseInt(internalDate)).toISOString() : new Date().toISOString();

  // Build description: check counterparty fields (PalmPay Recipient/Sender) if Narration/Description absent or label-like
  let description = descMatch ? descMatch[1].trim() : null;
  if (!description || description.length < 3 || /^(?:transfer amount|received amount|amount|details)\s*:?$/i.test(description)) {
    const counterpartyMatch = text.match(
      /(?:recipient name|beneficiary name|sender name|payer name|from name|sender)[:\s\r\n]+([^\n\r]{2,80})/i
    );
    const counterpartyBankMatch = text.match(
      /(?:recipient bank|beneficiary bank|sender bank|originating bank)[:\s\r\n]+([^\n\r]{2,60})/i
    );
    if (counterpartyMatch) {
      const cp = counterpartyMatch[1].trim();
      const cpBank = counterpartyBankMatch ? counterpartyBankMatch[1].trim() : '';
      description = `${isCredit ? 'Transfer from' : 'Transfer to'} ${cp}${cpBank ? ` (${cpBank})` : ''}`;
    } else if (/^(?:transfer amount|received amount|amount|details)\s*:?$/i.test(description || '')) {
      description = null;
    }
  }

  // Last-resort fallback if nothing was captured
  if (!description || description.length < 3) {
    description = `${isCredit ? 'Credit' : 'Debit'} via ${bank}`;
  }

  return {
    amount,
    balanceAfter,
    type: txType,
    reference: refMatch ? refMatch[1].trim() : `EMAIL-${msgId}`,
    description,
    date: txDate,
  };
}

